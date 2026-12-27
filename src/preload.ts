const { contextBridge, ipcRenderer } = require("electron");

const languagePrefix = "--linloop-ui-language=";
const languageArgument = process.argv.find((argument) => argument.startsWith(languagePrefix));
const requestedUILanguage = languageArgument?.slice(languagePrefix.length);
const initialUILanguage = requestedUILanguage === "en" || requestedUILanguage === "fr"
  ? requestedUILanguage : "zh";

async function invokeAI(channel, model) {
  try { return await ipcRenderer.invoke(channel, model); }
  catch (error) {
    throw new Error(error.message.replace(/^Error invoking remote method '[^']+': (?:Error: )?/, ""));
  }
}

contextBridge.exposeInMainWorld("linloop", {
  initialUILanguage,
  refine: (payload) => ipcRenderer.invoke("refine", payload),
  refineStream: (payload, onEvent) => {
    const requestId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const listener = (_event, message) => {
      if (message?.requestId === requestId) onEvent(message.event);
    };
    ipcRenderer.on("refine-stream", listener);
    return ipcRenderer.invoke("refine-stream", { ...payload, requestId })
      .finally(() => ipcRenderer.removeListener("refine-stream", listener));
  },
  copyText: (text) => ipcRenderer.invoke("copy-text", text),
  speechAvailable: process.platform === "darwin",
  speak: (text) => ipcRenderer.invoke("speak", text),
  dictionaryLookup: (text) => ipcRenderer.invoke("dictionary", text),
  eudicConnectionStatus: () => ipcRenderer.invoke("eudic-connection-status"),
  eudicWordStatus: (word, language) => ipcRenderer.invoke("eudic-word-status", word, language),
  eudicSaveWord: (word, language) => ipcRenderer.invoke("eudic-save-word", word, language),
  eudicMatches: (texts, language) => ipcRenderer.invoke("eudic-matches", texts, language),
  eudicAuthorization: () => ipcRenderer.invoke("eudic-authorization"),
  eudicLogin: () => ipcRenderer.invoke("eudic-login"),

  stopSpeaking: () => ipcRenderer.invoke("stop-speaking"),
  saveItems: (items) => ipcRenderer.invoke("save-items", items),
  listItems: () => ipcRenderer.invoke("list-items"),
  aiStatus: (model) => invokeAI("ai-status", model),
  initializeAI: () => invokeAI("ai-initialize", undefined),
  downloadModel: (model) => invokeAI("ai-download", model),
  deleteModel: (model) => invokeAI("ai-delete", model),
  onAIProgress: (fn) => ipcRenderer.on("ai-progress", (_event, progress) => fn(progress)),
  getSettings: () => ipcRenderer.invoke("get-settings"),
  setSettings: (partial) => ipcRenderer.invoke("set-settings", partial),
  dragWindow: (phase) => ipcRenderer.send("window-drag", phase),
  hide: () => ipcRenderer.send("hide"),
  resize: (height) => ipcRenderer.send("resize", height),
  onFocusInput: (fn) => ipcRenderer.on("focus-input", fn),
});
