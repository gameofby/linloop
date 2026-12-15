const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { app, BrowserWindow } = require("electron");
const localAI = require("../src/main/local-ai");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "linloop-ai-settings-"));
app.setPath("userData", dir);
let finish, fail;
let initialized = 0, downloads = 0, installed = false;
const models = [];
const mlx = localAI.DOWNLOAD_OPTIONS.length > 0;
const extra = mlx ? "qwen3.5:0.8b-nvfp4" : "qwen3:0.6b";
const custom = "fixture-model:latest";
localAI.initialize = async report => {
  initialized++; report("Preparing Ollama…");
  await new Promise((resolve, reject) => { finish = resolve; fail = reject; });
  installed = true; models.push(localAI.DEFAULT_MODEL);
};
localAI.downloadModel = async (model, report) => {
  downloads++; report("Downloading… 25%");
  await new Promise((resolve, reject) => { finish = resolve; fail = reject; });
  models.push(model);
};
localAI.LocalAI.prototype.ollamaBinary = () => installed ? "/fixture/ollama" : undefined;
localAI.LocalAI.prototype.models = async () => installed
  ? models.map(name => ({ name, details: { runner: "mlx" } }))
  : null;
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(check) {
  for (let n = 0; n < 200; n++) { if (await check()) return; await wait(25); }
  throw new Error("Timed out waiting for settings");
}
async function run() {
  await app.whenReady();
  require("../src/main/main");
  await until(() => BrowserWindow.getAllWindows().length);
  const win = BrowserWindow.getAllWindows()[0];
  await until(() => !win.webContents.isLoading());
  const js = code => win.webContents.executeJavaScript(code);
  await js("window.linloop.setSettings({ uiLanguage: 'en' }).then(() => applyLanguage('en'))");
  const store = require("../src/main/store");
  const out = path.join(process.cwd(), "out"); fs.mkdirSync(out, { recursive: true });
  win.showInactive();
  await js("input.value = 'A quiet space to write.'; resize(); updateSpeechControls()");
  const alignment = await js("({input:input.getBoundingClientRect().top, actions:document.querySelector('.bar').getBoundingClientRect().top, height:innerHeight})");
  assert.ok(Math.abs(alignment.input - alignment.actions) < 2, 'Toolbar must align with the first input line');
  assert.ok(alignment.input < 30, 'Input must start near the top without a separate toolbar row');
  assert.ok(alignment.height <= 200, 'The empty paper must not reserve a large blank window');
  await wait(100); fs.writeFileSync(path.join(out, "compact-paper.png"), (await win.capturePage()).toPNG());
  await js("input.value = ''; document.getElementById('gear').click()");
  await until(() => js("document.getElementById('ai-status').textContent === 'Not installed'"));
  assert.equal(await js("getComputedStyle(document.querySelector('.writing-area')).display"), 'none', 'Settings must replace the editor');
  assert.equal(await js("document.querySelectorAll('#settings details[open]').length"), 0);
  assert.equal(await js("document.querySelector('#host, #ai-install') === null"), true);
  assert.equal(await js("modelDropdownValue.textContent"), "Choose a model");
  assert.equal(await js("modelList.checkVisibility()"), false);
  await js("modelDropdownTrigger.click()");
  assert.equal(await js("modelDropdown.open && modelList.checkVisibility()"), true);
  await js("aiInitialize.click()");
  await until(() => initialized === 1);
  await js("document.getElementById('ai-initialize').click()");
  assert.equal(initialized, 1);
  assert.equal(await js("document.getElementById('model-progress').classList.contains('hidden')"), false);
  assert.equal(await js("document.getElementById('model-progress').hasAttribute('value')"), false);
  fs.writeFileSync(path.join(out, "model-progress.png"), (await win.capturePage()).toPNG());
  fail(new Error("Connection interrupted. Retry setup."));
  await until(() => js("downloadStatus.textContent.includes('Connection interrupted')"));
  await js("document.getElementById('ai-initialize').click()");
  await until(() => initialized === 2);
  finish();
  await until(() => js("!aiInitialize.isConnected && !modelSettings.disabled"));
  assert.equal(store.getSettings().model, localAI.DEFAULT_MODEL);
  const choice = model => `modelRow(${JSON.stringify(model)}).querySelector('input')`;
  const download = model => `modelRow(${JSON.stringify(model)}).querySelector('button')`;
  assert.equal(await js(`${choice(localAI.DEFAULT_MODEL)}.checked`), true);
  assert.equal(await js("modelDropdownValue.textContent"), localAI.DEFAULT_MODEL);
  await wait(100); fs.writeFileSync(path.join(out, "model-dropdown-open.png"), (await win.capturePage()).toPNG());
  assert.equal(await js("addModelRow.classList.contains('hidden')"), mlx);
  assert.equal(await js("availableHeading.isConnected"), mlx);
  assert.equal(await js(`modelRow('${extra}').classList.contains('available')`), true);
  assert.equal(await js(`getComputedStyle(modelRow('${extra}')).color !== getComputedStyle(modelRow('${localAI.DEFAULT_MODEL}')).color`), true);
  assert.equal(await js(`${download(extra)}.textContent`), "Download");
  await js(`${download(extra)}.click()`);
  await until(() => downloads === 1);
  assert.equal(initialized, 2, 'Adding a model must not initialize Ollama again');
  assert.equal(store.getSettings().model, localAI.DEFAULT_MODEL, 'Downloading must not switch the model');
  assert.equal(await js("downloadStatus.textContent"), `${extra}: Downloading… 25%`);
  assert.equal(await js("document.getElementById('model-progress').value"), 25);
  fs.writeFileSync(path.join(out, "model-progress.png"), (await win.capturePage()).toPNG());
  assert.equal(await js("document.getElementById('model-progress').classList.contains('hidden')"), false);
  finish();
  await until(() => js(`${choice(extra)} !== null && !modelSettings.disabled`));
  assert.equal(await js(`modelRow('${extra}').querySelector('button')`), null);
  assert.equal(await js(`modelRow('${extra}').classList.contains('available')`), false);
  assert.equal(store.getSettings().model, localAI.DEFAULT_MODEL);
  await js(`${choice(extra)}.click()`);
  await until(() => store.getSettings().model === extra);
  await until(() => js(`${choice(extra)}.checked && !modelSettings.disabled`));
  assert.equal(await js("modelDropdown.open"), false);
  assert.equal(await js("modelDropdownValue.textContent"), extra);
  assert.equal(await js("downloadStatus.classList.contains('hidden')"), true);
  assert.equal(await js("document.activeElement === modelDropdownTrigger"), true);
  await wait(100); fs.writeFileSync(path.join(out, "model-dropdown-closed.png"), (await win.capturePage()).toPNG());
  await js(`modelDropdownTrigger.click(); ${choice(extra)}.focus();
    ${choice(extra)}.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))`);
  assert.equal(await js("!modelDropdown.open && document.activeElement === modelDropdownTrigger"), true);
  await js("modelDropdownTrigger.click()");
  assert.equal(initialized, 2); assert.equal(downloads, 1);
  if (!mlx) {
    await js(`addModel.open = true; downloadInput.value = '${custom}';
      document.getElementById('add-model-form').requestSubmit()`);
    await until(() => downloads === 2);
    finish();
    await until(() => js(`modelRow('${custom}')?.querySelector('input') != null && !modelSettings.disabled`));
    assert.equal(await js("downloadInput.value"), "");
    assert.equal(store.getSettings().model, extra);
    models.splice(models.indexOf(custom), 1);
  }
  const resume = mlx ? "qwen3.5:2b-nvfp4" : "qwen3:1.7b";
  const pending = path.join(dir, "local-ai", "pending.json");
  fs.mkdirSync(path.dirname(pending), { recursive: true });
  fs.writeFileSync(pending, JSON.stringify({ key: resume }));
  await js("refreshAIStatus()");
  assert.equal(await js(`${download(resume)}.textContent`), "Resume download");
  fs.unlinkSync(pending);
  const completedDownloads = downloads;
  await assert.rejects(js("window.linloop.downloadModel('user/model')"), /Ollama library/);
  if (mlx) await assert.rejects(js("window.linloop.downloadModel('qwen2.5:0.5b')"), /Ollama MLX/);
  assert.equal(downloads, completedDownloads, 'Namespaced third-party models must be rejected before download');
  await js("document.getElementById('settings-close').click(); document.getElementById('gear').click()");
  await until(() => js("document.getElementById('ai-status').textContent === 'Ready'"));
  assert.equal(initialized, 2, 'Reopening settings must not install again');
  assert.equal(await js("aiInitialize.isConnected"), false);
  await until(() => js("shell.classList.contains('settings-open') && settingsEl.getBoundingClientRect().bottom <= innerHeight"));
  const dragTargets = await js(`(() => {
    const rect = settingsEl.getBoundingClientRect();
    const points = [[rect.left + 5, rect.top + rect.height / 2],
      [rect.right - 5, rect.top + rect.height / 2],
      [rect.left + rect.width / 2, rect.top + 5],
      [rect.left + rect.width / 2, rect.bottom - 5]];
    shell.setPointerCapture = () => {};
    function check(target) {
      const cursor = getComputedStyle(target).cursor;
      target.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1 }));
      const dragging = shell.classList.contains('dragging');
      shell.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }));
      return [cursor, dragging];
    }
    return [...points.map(([x, y]) => check(document.elementFromPoint(x, y))),
      ...[modelDropdownTrigger, document.querySelector('#preferences summary'), modelList.querySelector('button')].map(check)];
  })()`);
  assert.deepEqual(dragTargets.slice(0, 4), Array.from({ length: 4 }, () => ["grab", true]),
    "Each settings margin must start a drag and show an open hand");
  assert.ok(dragTargets.slice(4).every(([, dragging]) => !dragging), "Settings controls must stay interactive");

  await js("document.getElementById('settings-close').click()");
  store.setSettings({ dictionaryFirst: false });
  models.splice(models.indexOf(extra), 1);
  const checkDraft = () => js("input.value = 'Keep this draft.'; runRefine()");
  await checkDraft();
  assert.equal(await js("shell.classList.contains('settings-open') && modelDropdown.open"), true,
    "A missing model must open Settings and expand the dropdown");
  assert.equal(await js("document.activeElement === modelList.querySelector('input')"), true);
  assert.match(await js("modelStatus.textContent"), /Select an installed model/);
  assert.equal(await js("input.value"), "Keep this draft.");

  await js("document.getElementById('settings-close').click()");
  assert.equal(await js("document.activeElement === input"), true);
  models.length = 0;
  await checkDraft();
  assert.equal(await js(`document.activeElement === ${download(extra)}`), true);
  assert.match(await js("modelStatus.textContent"), /Download/);

  await js("document.getElementById('settings-close').click()");
  store.setSettings({ model: localAI.DEFAULT_MODEL });
  await checkDraft();
  assert.equal(await js("document.activeElement === aiInitialize"), true);
  assert.equal(await js("aiInitialize.textContent"), "Download default model");
  assert.match(await js("modelStatus.textContent"), mlx ? /4\.0 GB/ : /398 MB/);
  assert.equal(initialized, 2, "Opening the offer must not start a download");
  await js("document.getElementById('setup-later').click()");
  assert.equal(await js("shell.classList.contains('settings-open')"), false);
  assert.equal(await js("input.value"), "Keep this draft.");
  assert.equal(initialized, 2, "Declining must not start a download");

  installed = false;
  await checkDraft();
  assert.equal(await js("document.activeElement === aiInitialize"), true);
  assert.match(await js("modelStatus.textContent"), /also downloads Ollama/);
  const requests = [];
  require("../src/main/ollama").refineStream = async ({ mode, text, model }) => {
    requests.push({ mode, text, model });
    return { results: [{ text: `Fixture ${mode}` }], learnings: [], model };
  };
  await js("aiInitialize.click()");
  await until(() => initialized === 3);
  assert.equal(await js("document.getElementById('model-progress').classList.contains('hidden')"), false);
  assert.equal(requests.length, 0, "The draft must wait until setup succeeds");
  fail(new Error("Download interrupted. Try again."));
  await until(() => js("downloadStatus.textContent.includes('Download interrupted')"));
  assert.equal(await js("shell.classList.contains('settings-open')"), true);
  assert.equal(requests.length, 0);
  await js("aiInitialize.click()");
  await until(() => initialized === 4);
  finish();
  await until(() => js("grammarResultsEl.textContent.includes('Fixture grammar') && refineResultsEl.textContent.includes('Fixture refine')"));
  assert.equal(await js("shell.classList.contains('settings-open')"), false);
  assert.equal(await js("input.value"), "Keep this draft.");
  assert.equal(store.getSettings().model, localAI.DEFAULT_MODEL);
  assert.deepEqual(requests, ["grammar", "refine"].map(mode => ({ mode, text: "Keep this draft.", model: localAI.DEFAULT_MODEL })));
  console.log("PASS: model dropdown opens and closes, row downloads, direct selection, drag margins, model recovery, download confirmation and decline, setup retry, and automatic draft retry");
}
run().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => {
  fs.rmSync(dir, { recursive: true, force: true }); app.exit(process.exitCode || 0);
});
