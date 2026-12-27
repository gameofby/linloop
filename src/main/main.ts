const path = require("path");
const {
  app,
  BrowserWindow,
  Menu,
  Tray,
  nativeImage,
  globalShortcut,
  ipcMain,
  clipboard,
  screen,
  shell,
} = require("electron");
const store = require("./store");
const ollama = require("./ollama");
const localAI = require("./local-ai");
const { ModelUnavailableError } = require("./model-unavailable");
const speech = require("./speech");
const dictionary = require("./dictionary");
const eudic = require("./eudic");
const { detectLanguage } = require("./language");
const { normalizeUILanguage, setUILanguage, t, translate } = require("../shared/i18n");

let win;
let menuBarIcon;
let registeredHotkey = "";
let windowDrag = null;
let speechRequest = 0;

function stopSpeech() {
  ++speechRequest;
  speech.stop();
}

function createWindow() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  win = new BrowserWindow({
    width: 720,
    height: 180,
    x: Math.round((width - 720) / 2),
    y: Math.round(height * 0.18),
    frame: false,
    roundedCorners: false,
    transparent: true,
    resizable: false,
    movable: true,
    alwaysOnTop: true,
    skipTaskbar: false,
    show: false,
    hasShadow: false,
    fullscreenable: false,
    webPreferences: {
      preload: path.join(__dirname, "../preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      additionalArguments: [`--linloop-ui-language=${store.getSettings().uiLanguage}`],
    },
  });

  if (process.platform === "darwin") {
    // Keep the floating window below the native input method candidate window.
    win.setAlwaysOnTop(true, "floating");
    win.setVisibleOnAllWorkspaces(true, {
      visibleOnFullScreen: true,
      skipTransformProcessType: true,
    });
  } else {
    win.setAlwaysOnTop(true, "screen-saver");
  }
  win.loadFile(path.join(__dirname, "../renderer/index.html"));
  win.on("hide", () => { windowDrag = null; stopSpeech(); });
  win.on("closed", () => { stopSpeech(); win = undefined; });
}

function showWindow() {
  if (!win) createWindow();
  // The renderer must register its focus listener before the window opens.
  if (win.webContents.isLoadingMainFrame()) {
    win.webContents.once("did-finish-load", revealWindow);
    return;
  }
  revealWindow();
}

function revealWindow() {
  if (!win || win.isDestroyed()) return;
  if (process.platform === "darwin") {
    win.setVisibleOnAllWorkspaces(true, {
      visibleOnFullScreen: true,
      skipTransformProcessType: true,
    });
    win.show();
    win.moveTop();
    app.focus({ steal: true });
  } else {
    win.show();
  }
  win.focus();
  win.webContents.focus();
  win.webContents.send("focus-input");
}

function bindHotkey(hotkey) {
  if (hotkey === registeredHotkey) return true;
  try {
    if (typeof hotkey !== "string" || !hotkey.trim() ||
        !globalShortcut.register(hotkey, showWindow)) return false;
  } catch {
    return false;
  }
  if (registeredHotkey) globalShortcut.unregister(registeredHotkey);
  registeredHotkey = hotkey;
  return true;
}

function setWindowHeight(height) {
  if (!win) return;
  const bounds = win.getBounds();
  const area = screen.getDisplayMatching(bounds).workArea;
  const next = Math.min(area.height, Math.max(180, Math.min(860, Math.round(height))));
  const y = Math.max(area.y, Math.min(bounds.y, area.y + area.height - next));
  win.setBounds({ x: bounds.x, y, width: 720, height: next });
}

function createMenuBarIcon() {
  const image = nativeImage.createFromPath(path.join(__dirname, "LinloopTemplate.png"));
  image.setTemplateImage(true);
  menuBarIcon = new Tray(image);
  menuBarIcon.setToolTip("Linloop");
  menuBarIcon.on("click", showWindow);
  menuBarIcon.on("right-click", () => {
    const menu = Menu.buildFromTemplate([
      { label: t("menuOpen"), click: showWindow },
      { type: "separator" },
      { label: t("quitLinloop"), role: "quit" },
    ]);
    menuBarIcon.popUpContextMenu(menu);
  });
  app.dock.hide();
}

app.whenReady().then(async () => {
  await store.init();
  const settings = store.getSettings();
  setUILanguage(settings.uiLanguage);
  if (process.platform === "darwin") createMenuBarIcon();
  createWindow();
  const ok = bindHotkey(settings.hotkey);
  if (!ok) console.warn("hotkey failed:", settings.hotkey);
  showWindow();
});

app.on("activate", () => showWindow());
app.on("will-quit", () => {
  menuBarIcon?.destroy();
  localAI.stop();
  stopSpeech();
  globalShortcut.unregisterAll();
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

ipcMain.handle("get-settings", () => store.getSettings());

ipcMain.handle("set-settings", async (_e, partial) => {
  const next = partial || {};
  const previous = store.getSettings();
  const nextLanguage = normalizeUILanguage(next.uiLanguage ?? previous.uiLanguage);
  setUILanguage(nextLanguage);
  if (next.model != null && next.model !== previous.model) {
    try {
      await localAI.requireModel(next.model);
    } catch (error) {
      setUILanguage(previous.uiLanguage);
      throw error;
    }
  }
  if (!bindHotkey(next.hotkey ?? previous.hotkey)) {
    setUILanguage(previous.uiLanguage);
    return { ...previous, hotkeyOk: false,
      error: translate(nextLanguage, "hotkeyInvalid") };
  }
  try {
    const saved = store.setSettings(next);
    setUILanguage(saved.uiLanguage);
    return { ...saved, hotkeyOk: true };
  } catch (error) {
    setUILanguage(previous.uiLanguage);
    bindHotkey(previous.hotkey);
    throw error;
  }
});

ipcMain.handle("ai-status", (_event, model) => localAI.status(model || store.getSettings().model));
function reportAI(event, action, model) {
  return message => {
    if (!event.sender.isDestroyed()) event.sender.send("ai-progress", { action, model, message });
  };
}
ipcMain.handle("ai-initialize", async event => {
  await localAI.initialize(reportAI(event, "initialize", localAI.DEFAULT_MODEL));
  return localAI.status(store.getSettings().model);
});
ipcMain.handle("ai-download", async (event, model) => {
  const selected = localAI.parseModel(model).model;
  await localAI.downloadModel(selected, reportAI(event, "download", selected));
  return localAI.status(store.getSettings().model);
});
ipcMain.handle("ai-delete", async (event, model) => {
  const selected = localAI.parseModel(model).model;
  if (localAI.parseModel(store.getSettings().model).model === selected) {
    throw new Error(t("modelSwitchFirst"));
  }
  await localAI.deleteModel(selected, reportAI(event, "delete", selected));
  return localAI.status(store.getSettings().model);
});

ipcMain.handle("list-items", () => store.listItems());

ipcMain.handle("speak", async (_e, text) => {
  const id = ++speechRequest;
  // Let speech validate the payload before the native detector processes it.
  if (typeof text !== "string" || !text.trim() || text.length > 20000) return speech.speak(text);
  const language = await detectLanguage(text);
  if (id !== speechRequest) return { stopped: true };
  return speech.speak(text, language);
});
ipcMain.handle("dictionary", async (_e, text) => await detectLanguage(text) === "fr" ? null : dictionary.lookup(text));
ipcMain.handle("stop-speaking", stopSpeech);
ipcMain.handle("eudic-connection-status", () => eudic.connectionStatus());
ipcMain.handle("eudic-word-status", (_event, word, language) => eudic.wordStatus(word, language));
ipcMain.handle("eudic-save-word", (_event, word, language) => eudic.saveWord(word, language));
ipcMain.handle("eudic-matches", (_event, texts, language) => eudic.matches(texts, language));
ipcMain.handle("eudic-authorization", () => shell.openExternal("https://my.eudic.net/OpenAPI/Authorization"));
ipcMain.handle("eudic-login", async event => {
  const window = BrowserWindow.fromWebContents(event.sender);
  window?.setAlwaysOnTop(false);
  try {
    return await eudic.login();
  } finally {
    if (window && !window.isDestroyed()) window.setAlwaysOnTop(true, "screen-saver");
  }
});

ipcMain.handle("save-items", (_e, items) => store.saveItems(items || []));

ipcMain.handle("refine", async (_e, payload) => {
  const settings = store.getSettings();
  const text = String(payload?.text || "").trim();
  if (!text) throw new Error(t("typeSentenceFirst"));
  const language = await detectLanguage(text);
  if (language === "en" && settings.dictionaryFirst !== false) {
    try {
      const entry = await dictionary.lookup(text);
      if (entry && (dictionary.isLookupInput(text, payload?.mode) || entry.kind !== "sentence")) {
        return { dictionary: entry, results: [], learnings: [] };
      }
    } catch (error) {
      console.warn("macOS Dictionary lookup failed; using Ollama:", error);
    }
  }
  const connection = await localAI.connection(settings.model);
  return ollama.refine({
    ...connection,
    language,
    mode: payload?.mode === "grammar" ? "grammar" : "refine",
    text,
    bank: language === "fr" ? {} : store.itemsByKind(),
  });
});

ipcMain.handle("refine-stream", async (event, payload) => {
  const settings = store.getSettings();
  const text = String(payload?.text || "").trim();
  const requestId = String(payload?.requestId || "");
  if (!text) throw new Error(t("typeSentenceFirst"));
  const language = await detectLanguage(text);
  const send = (message) => {
    if (requestId && !event.sender.isDestroyed()) {
      event.sender.send("refine-stream", { requestId, event: message });
    }
  };
  const word = eudic.wordQuery(text);
  if (word) send({ type: "eudic-word", word, language });
  if (language === "en" && settings.dictionaryFirst !== false) {
    try {
      const entry = await dictionary.lookup(text);
      if (entry && (dictionary.isLookupInput(text, payload?.mode) || entry.kind !== "sentence")) {
        return { dictionary: entry, results: [], learnings: [] };
      }
    } catch (error) {
      console.warn("macOS Dictionary lookup failed; using Ollama:", error);
    }
  }
  const bank = language === "fr" ? {} : store.itemsByKind();
  let connection;
  try {
    connection = await localAI.connection(settings.model);
  } catch (error) {
    if (error instanceof ModelUnavailableError) return { modelUnavailable: true };
    throw error;
  }
  const request = (mode, section) => ollama.refineStream({
    ...connection,
    language,
    mode,
    text,
    bank,
    onModel: (model) => send({ type: "model", section, model: connection.displayModel || model }),
    onToken: (content) => send({ type: "delta", section, content }),
  });
  const responses = await Promise.allSettled([
    request("grammar", "grammar"),
    request("refine", "refine"),
  ]);
  if (responses.some(response => response.status === "rejected" && response.reason instanceof ModelUnavailableError)) {
    return { modelUnavailable: true };
  }
  const errors = responses.flatMap((response, index) => response.status === "rejected"
    ? [t("sectionError", {
        section: t(index === 0 ? "grammarCorrection" : "refine"),
        message: response.reason?.message || t("finishFailed"),
      })] : []);
  const grammar = responses[0].status === "fulfilled" ? responses[0].value : { results: [], learnings: [] };
  const refine = responses[1].status === "fulfilled" ? responses[1].value : { results: [], learnings: [] };
  const learnings = [...grammar.learnings, ...refine.learnings]
    .filter((item, index, all) =>
      all.findIndex((other) => other.kind === item.kind && other.term === item.term) === index);
  return {
    language,
    grammar: grammar.results[0] || null,
    refine: refine.results.slice(0, 1),
    learnings,
    models: [...new Set([grammar.model, refine.model].filter(Boolean))],
    errors,
  };
});

ipcMain.handle("copy-text", (_e, text) => {
  clipboard.writeText(String(text || ""));
  return true;
});

ipcMain.on("hide", () => win && win.hide());
ipcMain.on("resize", (_e, height) => setWindowHeight(height));

// Use pointer events so the drag area can show an open or closed hand.
ipcMain.on("window-drag", (event, phase) => {
  if (!win || event.sender !== win.webContents) return;
  if (phase === "end") { windowDrag = null; return; }
  const cursor = screen.getCursorScreenPoint();
  if (phase === "start") {
    windowDrag = { cursor, bounds: win.getBounds() };
  } else if (phase === "move" && windowDrag) {
    // Keep the pointer offset across displays, including negative coordinates.
    const { bounds, cursor: start } = windowDrag;
    const x = bounds.x + cursor.x - start.x;
    const y = bounds.y + cursor.y - start.y;
    win.setPosition(Math.round(x), Math.round(y));
  }
});
