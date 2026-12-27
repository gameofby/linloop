const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { app, BrowserWindow, globalShortcut, Tray, nativeImage } = require("electron");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "linloop-window-"));
app.setPath("userData", dir);
let openWindow;
const register = globalShortcut.register.bind(globalShortcut);
globalShortcut.register = (key, callback) => {
  openWindow = callback;
  return register(key, callback);
};
const hotkey = "Control+Alt+Shift+F12";
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(check, message) {
  for (let i = 0; i < 200; i++) {
    if (await check()) return;
    await wait(50);
  }
  throw new Error(message);
}
async function run() {
  await app.whenReady();
  const store = require("../src/main/store");
  await store.init();
  store.setSettings({ hotkey });
  let tray;
  if (process.platform === 'darwin') {
    const image = nativeImage.createFromPath(path.join(__dirname, '../src/main/LinloopTemplate.png'));
    assert.deepEqual(image.getSize(), { width: 16, height: 16 });
    assert.ok(image.getScaleFactors().includes(2));
    const setToolTip = Tray.prototype.setToolTip;
    Tray.prototype.setToolTip = function (title) {
      tray = this;
      Tray.prototype.setToolTip = setToolTip;
      return setToolTip.call(this, title);
    };
  }
  require("../src/main/main");
  await until(() => openWindow && BrowserWindow.getAllWindows().length, "Window must load");
  assert.ok(globalShortcut.isRegistered(hotkey), "The test shortcut must be registered");
  let win = BrowserWindow.getAllWindows()[0];
  await until(() => !win.webContents.isLoading(), "Renderer must load");
  await until(() => win.isVisible() && win.isFocused(), "Launch must open and focus the paper");
  const inputFocused = () => win.webContents.executeJavaScript("document.hasFocus() && document.activeElement.id === 'input' && getComputedStyle(document.getElementById('input')).display !== 'none'");
  await until(inputFocused, "Launch must show the native input caret");
  const out = path.join(process.cwd(), "out"); fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, "caret-on-open.png"), (await win.capturePage()).toPNG());
  win.hide();
  win.webContents.reload();
  openWindow();
  await until(() => !win.webContents.isLoading(), "Reload must finish before input focus");
  await until(inputFocused, "Opening during renderer load must restore the input caret");
  openWindow();
  await until(() => win.isFocused(), "Shortcut must focus the window");
  const other = new BrowserWindow({ width: 800, height: 600, fullscreenable: true });
  await other.loadURL("data:text/html,<title>Focus test</title>Other window");
  other.show();
  other.focus();
  await until(() => !win.isFocused(), "The other window must take focus");
  assert.ok(win.isVisible(), "Clicking another window must keep Linloop visible");
  if (process.platform === "darwin") {
    await until(() => other.isFocused(), "The other window must be focused before full screen");
    await wait(500);
    other.setFullScreen(true);
    await until(() => other.isFullScreen(), "The other window must enter full screen");
    await wait(1000);
    assert.ok(win.isVisible(), "A full-screen window must not hide Linloop");
    assert.ok(win.isVisibleOnAllWorkspaces(), "Linloop must remain available across Spaces");
    other.setFullScreen(false);
    await until(() => !other.isFullScreen(), "The other window must leave full screen");
    await wait(1000);
    assert.equal(app.dock.isVisible(), false);
    let menu;
    tray.popUpContextMenu = value => { menu = value; };
    tray.emit('right-click');
    assert.ok(menu.items.some(item => item.role === 'quit'));
  }
  other.destroy();
  openWindow();
  openWindow();
  assert.ok(win.isVisible(), "Repeated shortcut use must not hide the window");
  await until(() => win.isFocused(), "Shortcut must restore focus");
  await win.webContents.executeJavaScript(`{
    const input = document.getElementById("input");
    input.focus();
    input.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    const escape = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    input.dispatchEvent(escape);
    if (escape.defaultPrevented) throw new Error("Escape must remain available to the input method");
    input.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }));
  }`);
  assert.ok(win.isVisible(), "Escape during composition must keep Linloop visible");
  win.webContents.sendInputEvent({ type: "keyDown", keyCode: "Escape" });
  win.webContents.sendInputEvent({ type: "keyUp", keyCode: "Escape" });
  await until(() => !win.isVisible(), "Escape must hide the window");
  if (tray) tray.emit('click');
  else app.emit('activate');
  await until(inputFocused, "Opening the editor must restore the input caret");
  assert.ok(win.isVisible(), "Opening the editor must show the hidden window");
  await win.webContents.executeJavaScript("document.getElementById('gear').focus()");
  win.webContents.sendInputEvent({ type: "keyDown", keyCode: "Escape" });
  win.webContents.sendInputEvent({ type: "keyUp", keyCode: "Escape" });
  await until(() => !win.isVisible(), "Escape must also work outside the input field");
  openWindow();
  win.close();
  app.emit("activate");
  win = BrowserWindow.getAllWindows()[0];
  await until(() => win && win.isVisible(), "Activation must recreate a closed window");
  app.once("will-quit", () => {
    assert.equal(globalShortcut.isRegistered(hotkey), false);
    if (tray) assert.ok(tray.isDestroyed());
    console.log("PASS: launch caret, focus during page load, menu bar, focus loss, full screen, shortcut, Escape, native close, and Quit cleanup");
  });
  app.quit();
}
run().catch(error => { console.error(error); app.exit(1); });
app.on("quit", () => fs.rmSync(dir, { recursive: true, force: true }));
