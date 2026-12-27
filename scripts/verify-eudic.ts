import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { app, BrowserWindow } from "electron";

const userData = mkdtempSync(join(tmpdir(), "linloop-eudic-"));
app.setPath("userData", userData);
const existing = { word: "durable", star: 3 };
const words = new Map([[existing.word, existing]]);
const additions: unknown[] = [];
let categoryStatus = 200;
const server = createServer(async (request, response) => {
  const url = new URL(request.url, "http://127.0.0.1");
  const word = url.searchParams.get("word");
  const resource = url.pathname.split("/").at(-1);
  response.setHeader("Content-Type", "application/json");
  if (resource === "category") {
    response.statusCode = categoryStatus;
    response.end(JSON.stringify({ data: [{ id: "0" }, { id: "132314173819830130" }] }));
  } else if (resource === "word") {
    const saved = words.get(word);
    response.statusCode = saved ? 200 : 404;
    response.end(JSON.stringify(saved || {}));
  } else if (resource === "words" && request.method === "GET") {
    const id = url.searchParams.get("category_id");
    const page = url.searchParams.get("page");
    const firstPage = Array.from({ length: 100 }, (_, index) => ({ word: `term${index}`, star: 1 }));
    const data = id === "0" ? [...words.values()] : page === "0" ? firstPage : [{ word: "serendipity", star: 1 }];
    response.end(JSON.stringify({ data }));
  } else if (resource === "words" && request.method === "POST") {
    let body = "";
    for await (const chunk of request) body += chunk;
    const addition = JSON.parse(body);
    additions.push(addition);
    words.set(addition.words[0], { word: addition.words[0], star: 1 });
    response.writeHead(201).end(JSON.stringify({ message: "Saved" }));
  } else {
    response.writeHead(404).end("{}");
  }
});

const wait = () => new Promise(resolve => setTimeout(resolve, 25));
async function until(check: () => Promise<unknown> | unknown) {
  for (let i = 0; i < 300; i++) {
    if (await check()) return;
    await wait();
  }
  throw new Error("Eudic control did not appear.");
}

async function verify() {
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  process.env.EUDIC_API_BASE_URL = `http://127.0.0.1:${address.port}`;
  process.env.EUDIC_API_TOKEN = "fixture";
  require("../src/main/local-ai").connection = async () => ({ model: "fixture" });
  require("../src/main/ollama").refineStream = async ({ mode }) => ({
    model: "fixture",
    results: [{
      text: mode === "grammar" ? "This is **Durable**." : "An opportunity for serendipity. Indurable.",
      translation: "durable",
    }],
    learnings: [],
  });
  await app.whenReady();
  require("../src/main/main");
  await until(() => BrowserWindow.getAllWindows().length);
  const win = BrowserWindow.getAllWindows()[0];
  await until(() => !win.webContents.isLoading());
  const js = (source: string) => win.webContents.executeJavaScript(source);
  const enter = (text: string) => js(`input.value = ${JSON.stringify(text)}; runRefine(); void 0`);
  const lookup = () => js("document.getElementById('eudic-word').textContent.trim()");

  const checkPanel = async (state: string) => {
    await until(() => js(`eudicStatus.dataset.state === '${state}'`));
    for (const id of ['eudic-connect', 'eudic-authorization']) {
      assert.equal(await js(`document.getElementById('${id}').checkVisibility()`), state === 'disconnected');
    }
    assert.equal(await js('eudicRetry.checkVisibility()'), state === 'unavailable');
  };
  await js("window.linloop.setSettings({ uiLanguage: 'en' }).then(() => applyLanguage('en'))");
  await js('openSettings()');
  await checkPanel('connected');
  assert.equal(await js('eudicStatus.textContent'), 'Connected');
  categoryStatus = 503;
  await js('closeSettings(); openSettings()');
  await checkPanel('unavailable');
  categoryStatus = 401;
  await js('eudicRetry.click()');
  await checkPanel('disconnected');
  categoryStatus = 200;
  await js('closeSettings(); openSettings()');
  await checkPanel('connected');
  await js('closeSettings()');

  await enter("durable");
  await until(async () => await lookup() === "Saved in Eudic");
  assert.deepEqual(additions, []);

  await enter("curiosity");
  await until(async () => await lookup() === "Save to Eudic as unknown");
  await js("document.querySelector('#eudic-word button').click()");
  await until(async () => await lookup() === "Saved in Eudic");
  assert.deepEqual(additions, [{ language: "en", category_id: "0", words: ["curiosity"] }]);

  await enter("This is a sentence with several words.");
  await until(() => js("document.querySelectorAll('.eudic-matches:not(.hidden)').length === 2"));
  assert.equal(await js("document.querySelector('#grammar-results .eudic-matches').textContent"), "Eudic durable");
  assert.equal(await js("document.querySelector('#refine-results .eudic-matches').textContent"), "Eudic serendipity");
  assert.equal(await lookup(), "");
  console.log("PASS: Eudic lookup, save, custom studylist pagination, and whole-word result matches");
}

verify().catch(error => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => {
  server.close();
  for (const window of BrowserWindow.getAllWindows()) window.destroy();
  rmSync(userData, { recursive: true, force: true });
  app.exit(Number(process.exitCode) || 0);
});
