// @ts-nocheck

const input = document.getElementById("input");
const inputPreview = document.getElementById("input-preview");
const renderMarkdown = window.renderMarkdown;
const i18n = window.LinloopI18n;
let activeUILanguage = i18n.normalizeUILanguage(window.linloop.initialUILanguage);
const t = (key, values = {}) => i18n.translate(activeUILanguage, key, values);

function showInputPreview(preview = document.activeElement !== input) {
  preview = preview && Boolean(input.value.trim());
  inputPreview.innerHTML = renderMarkdown(input.value);
  inputPreview.classList.toggle("hidden", !preview);
  input.classList.toggle("previewing", preview);
}
input.addEventListener("blur", () => { showInputPreview(true); resize(); });
input.addEventListener("focus", () => { showInputPreview(false); resize(); });
function editInput() {
  showInputPreview(false);
  input.focus();
  resize();
}
inputPreview.addEventListener("click", editInput);
inputPreview.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    editInput();
  }
});
const statusEl = document.getElementById("status");
const modelNoteEl = document.getElementById("model-note");
const dictionaryEl = document.getElementById("dictionary");
const eudicWordEl = document.getElementById("eudic-word");
const assistEl = document.getElementById("assist");
const grammarResultsEl = document.getElementById("grammar-results");
const refineResultsEl = document.getElementById("refine-results");
const settingsEl = document.getElementById("settings");

let grammarResult = null;
let dictionaryEntry = null;
let results = [];
let selected = 0;
let timer;
let composing = false;
let inflight = 0;
let speaking = null;
let speechRequest = 0;
let lastModels = [];
let hotkeyHintKey = "";
let hotkeyHintValues = {};
const speakInput = document.getElementById("speak-input");
const speechAvailable = window.linloop.speechAvailable;
const streaming = { grammar: "", refine: "" };
speakInput.classList.toggle("hidden", !speechAvailable);

function updateSpeechControls() {
  speakInput.disabled = !input.value.trim();
  document.querySelectorAll(".speech").forEach((button) => {
    const key = button.id === "speak-input" ? "input" : button.dataset.key;
    const active = speaking === key;
    button.classList.toggle("playing", active);
    const icon = button.querySelector(".speech-icon") || button;
    icon.innerHTML = active
      ? `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="1.5"/></svg>`
      : `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7 4.5 10H2v4h2.5L9 17V7Z"/><path d="M13 8.5a5 5 0 0 1 0 7M16 5.5a9 9 0 0 1 0 13"/></svg>`;
    button.setAttribute("aria-label", active ? t("stopPronunciation") :
      key === "input" ? t("pronounceInput") : key === "dictionary" ? t("pronounceDictionaryWord") :
        t("pronounceSuggestion", { number: Number(button.dataset.i) + 1 }));
    button.setAttribute("aria-pressed", String(active));
  });
}

async function stopSpeaking() {
  ++speechRequest;
  speaking = null;
  updateSpeechControls();
  await window.linloop.stopSpeaking();
}

async function pronounce(key, text) {
  if (speaking === key) return stopSpeaking();
  const id = ++speechRequest;
  speaking = key;
  updateSpeechControls();
  try {
    await window.linloop.speak(text);
  } catch (err) {
    if (id === speechRequest) {
      setStatus(err.message || String(err));
      resize();
    }
  } finally {
    if (id === speechRequest) {
      speaking = null;
      updateSpeechControls();
    }
  }
}

speakInput.addEventListener("click", () => pronounce("input", input.value));

function setStatus(text) {
  statusEl.textContent = text || "";
  statusEl.classList.toggle("hidden", !text);
}

function setModelNote(models) {
  lastModels = [...new Set(models)].filter(Boolean);
  const text = lastModels.join(", ");
  modelNoteEl.textContent = text ? t("modelVia", { models: text }) : "";
  modelNoteEl.title = modelNoteEl.textContent;
  modelNoteEl.classList.toggle("hidden", !text);
}

function resize() {
  input.style.height = "auto";
  input.style.height = `${Math.min(300, Math.max(112, input.scrollHeight))}px`;
  const height = document.querySelector(".shell").scrollHeight + 2;
  window.linloop.resize(height);
}

function decodeJsonString(value) {
  try {
    return JSON.parse(`"${value}"`);
  } catch {
    return value.replaceAll("\\n", " ").replaceAll('\\"', '"');
  }
}

function streamingResults(raw) {
  const items = [];
  let current = {};
  const pattern = /"(text|translation|note)"\s*:\s*"((?:\\.|[^"\\])*)("?)/g;
  for (const match of raw.split('"learnings"')[0].matchAll(pattern)) {
    const value = decodeJsonString(match[2]).trim();
    if (!value) continue;
    if (match[1] === "text" && current.text) {
      items.push(current);
      current = {};
    }
    current[match[1]] = value;
    if (match[1] === "text") current.complete = match[3] === '"';
  }
  if (current.text) items.push(current);
  return items;
}

function copyAriaLabel(section) {
  return section === "grammar" ? t("copyGrammar") : t("copyRefine");
}

function resultRows(items, section, selectedIndex = -1) {
  return items.map((item, i) => {
    const key = `${section}-${i}`;
    return `
      <div class="result-row ${i === selectedIndex ? "active" : ""}">
        <button class="item" data-section="${section}" data-i="${i}">
          <div class="text markdown">${renderMarkdown(item.text)}</div>
          <div class="translation markdown">${renderMarkdown(item.translation || item.translationError || t("translating"))}</div>
          ${item.note ? `<div class="note markdown">${renderMarkdown(item.note)}</div>` : ""}
        </button>
        <button class="copy" data-section="${section}" data-i="${i}" title="${escapeHtml(t("copyResult"))}" aria-label="${escapeHtml(copyAriaLabel(section))}" ${item.complete === false ? "disabled" : ""}>${escapeHtml(t("copy"))}</button>
        ${speechAvailable ? `<button class="speech" data-key="${key}" data-section="${section}" data-i="${i}" title="${escapeHtml(t("pronounceSuggestion", { number: i + 1 }))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7 4.5 10H2v4h2.5L9 17V7Z"/><path d="M13 8.5a5 5 0 0 1 0 7M16 5.5a9 9 0 0 1 0 13"/></svg></button>` : ""}
        <div class="eudic-matches hidden"></div>
      </div>`;
  }).join("");
}

function renderResultList(container, items, section, selectedIndex = -1, placeholder = "") {
  if (!items.length) {
    container.innerHTML = `<div class="result-placeholder">${escapeHtml(placeholder)}</div>`;
    return;
  }
  // Keep buttons mounted so token updates cannot interrupt a pointer click.
  if (container.querySelectorAll(".result-row").length !== items.length) {
    container.innerHTML = resultRows(items, section, selectedIndex);
  }
  items.forEach((item, i) => {
    const row = container.children[i];
    row.classList.toggle("active", i === selectedIndex);
    row.querySelector(".item").disabled = item.complete === false;
    const copyButton = row.querySelector(".copy");
    copyButton.disabled = item.complete === false;
    copyButton.title = t("copyResult");
    if (copyButton.copyTimer) {
      copyButton.textContent = t("copied");
      copyButton.setAttribute("aria-label", t("copiedResult"));
    } else {
      copyButton.textContent = t("copy");
      copyButton.setAttribute("aria-label", copyAriaLabel(section));
    }
    const speechButton = row.querySelector(".speech");
    if (speechButton) speechButton.title = t("pronounceSuggestion", { number: i + 1 });
    for (const field of ["text", "translation", "note"]) {
      let element = row.querySelector(`.${field}`);
      if (!element) {
        element = document.createElement("div");
        element.className = `${field} markdown`;
        row.querySelector(".item").append(element);
      }
      const value = field === "translation"
        ? item.translation || item.translationError || t("translating") : item[field];
      element.innerHTML = renderMarkdown(value);
      element.hidden = !value;
    }
  });
  updateSpeechControls();
}

function resetAssist() {
  setModelNote([]);
  streaming.grammar = "";
  streaming.refine = "";
  grammarResult = null;
  results = [];
  selected = 0;
  grammarResultsEl.replaceChildren();
  refineResultsEl.replaceChildren();
  assistEl.classList.add("hidden");
}

function showAssist(placeholders = true) {
  assistEl.classList.remove("hidden");
  renderResultList(grammarResultsEl, grammarResult ? [grammarResult] : [], "grammar", -1,
    placeholders ? t("generating") : "");
  renderResultList(refineResultsEl, results, "refine", selected,
    placeholders ? t("generating") : "");
  updateSpeechControls();
  resize();
}

function renderStreaming(section, raw) {
  const items = streamingResults(raw).slice(0, 1);
  if (section === "grammar") grammarResult = items[0] || null;
  if (section === "refine") results = items;
  showAssist(true);
}

function renderResults(placeholders = false) {
  showAssist(placeholders);
}

function renderDictionary(entry) {
  dictionaryEntry = entry;
  if (!entry) {
    dictionaryEl.classList.add("hidden");
    dictionaryEl.replaceChildren();
    return;
  }
  const source = ["macOS Dictionary", "macOS 词典", "Dictionnaire macOS"].includes(entry.source)
    ? t("macosDictionary") : entry.source;
  dictionaryEl.innerHTML = `
    <div class="dictionary-head">
      ${speechAvailable ? `<button class="speech dictionary-pronounce" data-key="dictionary" title="${escapeHtml(t("pronounceDictionaryWord"))}">` : "<div>"}
        <span><span class="dictionary-word">${escapeHtml(entry.title)}</span>
        ${entry.phonetic ? `<span class="dictionary-phonetic">${escapeHtml(entry.phonetic)}</span>` : ""}</span>
        ${speechAvailable ? '<span class="speech-icon" aria-hidden="true"></span></button>' : "</div>"}
      <span class="dictionary-source">${escapeHtml(source)}</span>
    </div>
    ${entry.definitions?.length
      ? `<ol class="dictionary-definitions">${entry.definitions.map((definition) =>
          `<li class="markdown">${renderMarkdown(definition)}</li>`).join("")}</ol>`
      : `<div class="dictionary-body markdown">${renderMarkdown(entry.compact || "")}</div>`}
  `;
  dictionaryEl.classList.remove("hidden");
  updateSpeechControls();
  resize();
}

dictionaryEl.addEventListener("click", (event) => {
  if (event.target.closest(".dictionary-pronounce") && dictionaryEntry) {
    pronounce("dictionary", dictionaryEntry.title);
  }
});

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function clearEudicWord() {
  eudicWordEl.replaceChildren();
  eudicWordEl.classList.add("hidden");
}

async function showEudicWord({ word, language }, id) {
  const status = await window.linloop.eudicWordStatus(word, language);
  if (id !== inflight) return;
  const control = document.createElement("button");
  control.type = "button";
  control.className = "action";
  function showStatus(current) {
    if (id !== inflight) return;
    eudicWordEl.replaceChildren();
    if (current === "saved") {
      const badge = document.createElement("span");
      badge.className = "eudic-badge";
      badge.textContent = t("eudicSaved");
      eudicWordEl.append(badge);
    } else if (current === "disconnected") {
      control.textContent = t("eudicConnect");
      control.onclick = () => openSettings();
      eudicWordEl.append(control);
    } else if (current === "unsaved") {
      control.textContent = t("eudicSave");
      control.onclick = async () => {
        control.disabled = true;
        control.textContent = t("eudicSaving");
        const saved = await window.linloop.eudicSaveWord(word, language);
        control.disabled = false;
        showStatus(saved);
      };
      eudicWordEl.append(control);
    } else {
      eudicWordEl.textContent = t("eudicError");
    }
    eudicWordEl.classList.remove("hidden");
    resize();
  }
  showStatus(status);
}

async function showEudicMatches(language, id) {
  const rows = [grammarResultsEl, refineResultsEl].map(section => section.querySelector(".result-row"));
  const text = rows.map(row => row?.querySelector(".text")?.innerText || "");
  const matches = await window.linloop.eudicMatches(text, language);
  if (id !== inflight) return;
  matches.forEach((words, index) => {
    const element = rows[index]?.querySelector(".eudic-matches");
    if (!element || !words.length) return;
    const badge = document.createElement("span");
    badge.className = "eudic-badge";
    badge.textContent = "Eudic";
    element.replaceChildren(badge, " ", words.join(", "));
    element.classList.remove("hidden");
  });
  resize();
}

async function runRefine() {
  clearTimeout(timer);
  const text = input.value.trim();
  if (!text) return;
  if (speaking && speaking !== "input") stopSpeaking();
  const id = ++inflight;
  renderDictionary(null);
  clearEudicWord();
  resetAssist();
  setStatus(t("generating"));
  resize();
  const models = new Set();
  try {
    const data = await window.linloop.refineStream({ text }, (event) => {
      if (id !== inflight) return;
      if (event?.type === "eudic-word") {
        void showEudicWord(event, id);
      } else if (event?.type === "model") {
        models.add(event.model);
        setModelNote(models);
        setStatus("");
        showAssist(true);
      } else if (event?.type === "delta") {
        const section = event.section === "grammar" ? "grammar" : "refine";
        streaming[section] += String(event.content || "");
        renderStreaming(section, streaming[section]);
      }
    });
    if (id !== inflight) return;
    if (data.modelUnavailable) {
      resetAssist();
      setStatus(t("openSettingsToModel"));
      await openSettings({ draftRequest: id });
      return;
    }
    if (data.dictionary) {
      resetAssist();
      renderDictionary(data.dictionary);
      setStatus("");
      resize();
      return;
    }
    grammarResult = data.grammar || null;
    results = (data.refine || []).slice(0, 1);
    setModelNote(data.models || models);
    selected = 0;
    showAssist(false);
    void showEudicMatches(data.language, id);
    setStatus(data.errors?.length ? data.errors.join(" ") : "");
    resize();
  } catch (err) {
    if (id !== inflight) return;
    resetAssist();
    setStatus(err.message || String(err));
    resize();
  }
}

async function choose(section, index) {
  const item = section === "grammar" ? grammarResult : results[index];
  if (!item || item.complete === false) return;
  if (section === "refine") selected = index;
  renderResults();
  const button = document.querySelector(`#${section}-results .copy[data-i="${index}"]`);
  try {
    await window.linloop.copyText(item.text);
    if (button) {
      button.textContent = t("copied");
      button.setAttribute("aria-label", t("copiedResult"));
      clearTimeout(button.copyTimer);
      button.copyTimer = setTimeout(() => {
        button.textContent = t("copy");
        button.setAttribute("aria-label", copyAriaLabel(section));
        button.copyTimer = null;
      }, 1500);
    }
  } catch {
    setStatus(t("copyFailed"));
  }
  resize();
}

function schedule() {
  clearTimeout(timer);
  timer = setTimeout(runRefine, 500);
}

input.addEventListener("input", () => {
  ++inflight;
  clearTimeout(timer);
  setStatus("");
  if (speaking) stopSpeaking();
  updateSpeechControls();
  renderDictionary(null);
  clearEudicWord();
  resetAssist();
  showInputPreview();
  resize();
  if (!composing && input.value.trim()) schedule();
});

input.addEventListener("compositionstart", () => {
  composing = true;
  ++inflight;
  clearTimeout(timer);
});
input.addEventListener("compositionend", () => {
  composing = false;
  if (input.value.trim()) schedule();
});

input.addEventListener("keydown", (event) => {
  if (event.isComposing || composing) return;
  if (event.key === "Escape") {
    event.preventDefault();
    window.linloop.hide();
  } else if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && !event.shiftKey) {
    event.preventDefault();
    runRefine();
  } else if (event.key === "Enter" && event.shiftKey && (event.metaKey || event.ctrlKey)) {
    event.preventDefault();
    if (results.length) choose("refine", selected);
    else if (grammarResult) choose("grammar", 0);
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !event.defaultPrevented && !event.isComposing && !composing) {
    event.preventDefault();
    if (!modelList.classList.contains("hidden")) {
      setPickerOpen(false);
      modelSelect.focus();
      return;
    }
    window.linloop.hide();
  }
});

function handleResultClick(event) {
  const speechButton = event.target.closest(".speech");
  if (speechButton) {
    const section = speechButton.dataset.section;
    const index = Number(speechButton.dataset.i);
    const item = section === "grammar" ? grammarResult : results[index];
    if (item) pronounce(speechButton.dataset.key, item.text);
    return;
  }
  const button = event.target.closest(".item, .copy");
  if (button) choose(button.dataset.section, Number(button.dataset.i));
}

grammarResultsEl.addEventListener("click", handleResultClick);
refineResultsEl.addEventListener("click", handleResultClick);

function applyTheme(theme) {
  const next = ["auto", "dark", "light"].includes(theme) ? theme : "auto";
  document.documentElement.dataset.theme = next;
  document.querySelectorAll(".theme").forEach((btn) => {
    btn.classList.toggle("on", btn.dataset.theme === next);
  });
}

function applyLanguage(language) {
  activeUILanguage = i18n.normalizeUILanguage(language);
  document.documentElement.lang = i18n.htmlLanguage(activeUILanguage);
  document.querySelectorAll("[data-i18n]").forEach((element) => {
    element.textContent = t(element.dataset.i18n);
  });
  document.querySelectorAll("[data-i18n-aria-label]").forEach((element) => {
    element.setAttribute("aria-label", t(element.dataset.i18nAriaLabel));
  });
  document.querySelectorAll("[data-i18n-title]").forEach((element) => {
    element.setAttribute("title", t(element.dataset.i18nTitle));
  });
  document.querySelectorAll("[data-heading]").forEach((element) => {
    element.innerHTML = renderMarkdown(`## ${t(element.dataset.heading)}`);
  });
  document.querySelectorAll(".language").forEach((button) => {
    button.classList.toggle("on", button.dataset.uiLanguage === activeUILanguage);
  });
  setupLater.textContent = t("notNow");
  setModelNote(lastModels);
  updateHotkeyHint(savedHotkey);
  if (hotkeyHintKey) showFieldStatus(hotkeyHint, t(hotkeyHintKey, hotkeyHintValues));
  if (!assistEl.classList.contains("hidden")) {
    const generating = !grammarResult && !results.length;
    renderResultList(grammarResultsEl, grammarResult ? [grammarResult] : [], "grammar", -1,
      generating ? t("generating") : "");
    renderResultList(refineResultsEl, results, "refine", selected,
      generating ? t("generating") : "");
  }
  if (dictionaryEntry) renderDictionary(dictionaryEntry);
  updateSpeechControls();
}

const hotkeyInput = document.getElementById("hotkey");
const hotkeyHint = document.getElementById("hotkey-hint");
const defaultHotkey = "CommandOrControl+Shift+L";
let savedHotkey = defaultHotkey;

function hotkeyLabel(value) {
  const mac = navigator.platform.includes("Mac");
  return value.replaceAll("CommandOrControl", mac ? "Cmd" : "Ctrl")
    .replaceAll("Control", "Ctrl").replaceAll("Command", "Cmd");
}

function updateHotkeyHint(value) {
  savedHotkey = value;
  input.title = t("openLinloop", { hotkey: hotkeyLabel(value) });
}

function setHotkeyHint(key, values = {}) {
  hotkeyHintKey = key;
  hotkeyHintValues = values;
  showFieldStatus(hotkeyHint, t(key, values));
}

function clearHotkeyHint() {
  hotkeyHintKey = "";
  hotkeyHintValues = {};
  showFieldStatus(hotkeyHint, "");
}

hotkeyInput.addEventListener("focus", () => {
  setHotkeyHint("hotkeyPress");
});
hotkeyInput.addEventListener("keydown", (event) => {
  if (event.key === "Tab") return;
  event.preventDefault();
  event.stopPropagation();
  if (event.key === "Escape") {
    hotkeyInput.value = savedHotkey;
    hotkeyInput.blur();
    clearHotkeyHint();
    return;
  }
  if (event.isComposing || event.repeat ||
      ["Control", "Meta", "Alt", "Shift"].includes(event.key)) return;
  const key = /^Key[A-Z]$/.test(event.code) ? event.code.slice(3)
    : /^Digit[0-9]$/.test(event.code) ? event.code.slice(5)
    : ({ " ": "Space", ArrowUp: "Up", ArrowDown: "Down", ArrowLeft: "Left", ArrowRight: "Right" }[event.key]
      || event.key);
  if (!/^(?:[A-Z0-9]|F(?:[1-9]|1[0-9]|2[0-4])|Space|Enter|Tab|Backspace|Delete|Insert|Home|End|PageUp|PageDown|Up|Down|Left|Right)$/i.test(key) ||
      !(event.ctrlKey || event.metaKey || event.altKey || event.shiftKey)) {
    setHotkeyHint("hotkeyModifier");
    return;
  }
  hotkeyInput.value = [event.metaKey && "Command", event.ctrlKey && "Control",
    event.altKey && "Alt", event.shiftKey && "Shift", key].filter(Boolean).join("+");
  setHotkeyHint("hotkeySelected", { hotkey: hotkeyLabel(hotkeyInput.value) });
});
document.getElementById("hotkey-reset").addEventListener("click", () => {
  hotkeyInput.value = defaultHotkey;
  setHotkeyHint("hotkeyDefault");
});

const shell = document.querySelector(".shell");
let dragPointer = null;
shell.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || event.target.closest("input, textarea, button, label, select, summary, progress, .editor-content, .status, .field-status, .model-list, .list, .dictionary")) return;
  event.preventDefault();
  shell.setPointerCapture(event.pointerId);
  dragPointer = event.pointerId;
  shell.classList.add("dragging");
  window.linloop.dragWindow("start");
});
shell.addEventListener("pointermove", (event) => {
  if (event.pointerId === dragPointer) window.linloop.dragWindow("move");
});
function endWindowDrag() {
  if (dragPointer === null) return;
  const pointer = dragPointer;
  dragPointer = null;
  shell.classList.remove("dragging");
  if (shell.hasPointerCapture(pointer)) shell.releasePointerCapture(pointer);
  window.linloop.dragWindow("end");
}
shell.addEventListener("pointerup", endWindowDrag);
shell.addEventListener("pointercancel", endWindowDrag);
shell.addEventListener("lostpointercapture", endWindowDrag);
window.addEventListener("blur", endWindowDrag);

function showFieldStatus(element, message) {
  element.textContent = message;
  element.classList.toggle("hidden", !message);
}
let settingsRequest = 0;
let modelRecoveryRequest = null;
let defaultSetupRequest = null;
function closeSettings() {
  setPickerOpen(false);
  ++settingsRequest;
  modelRecoveryRequest = null;
  defaultSetupRequest = null;
  setupLater.classList.add("hidden");
  settingsEl.classList.add("hidden");
  shell.classList.remove("settings-open");
  editInput();
}
async function openSettings({ draftRequest } = {}) {
  const request = ++settingsRequest;
  if (draftRequest != null && shell.classList.contains("settings-open")) {
    modelRecoveryRequest = draftRequest;
    void refreshEudic();
    await refreshAIStatus(true);
    return;
  }
  const settings = await window.linloop.getSettings();
  if (request !== settingsRequest || (draftRequest != null && draftRequest !== inflight)) return;
  modelRecoveryRequest = draftRequest ?? null;
  applyLanguage(settings.uiLanguage);
  hotkeyInput.value = settings.hotkey;
  updateHotkeyHint(settings.hotkey);
  clearHotkeyHint();
  document.getElementById("dictionary-first").checked = settings.dictionaryFirst !== false;
  applyTheme(settings.theme);
  settingsEl.classList.remove("hidden");
  shell.classList.add("settings-open");
  settingsEl.querySelectorAll("details").forEach(details => { details.open = false; });
  showFieldStatus(modelStatus, modelRecoveryRequest != null ? t("selectModelForRecovery") : "");
  showFieldStatus(downloadStatus, "");
  void refreshEudic();
  resize();
  await refreshAIStatus(modelRecoveryRequest != null);
}
document.getElementById("gear").addEventListener("click", () => openSettings());
document.getElementById("settings-close").addEventListener("click", closeSettings);
settingsEl.querySelectorAll("details").forEach(details => details.addEventListener("toggle", resize));
document.getElementById("eudic-authorization").addEventListener("click", () => window.linloop.eudicAuthorization());
const eudicStatus = document.getElementById("eudic-connection-status");
const eudicActions = document.getElementById("eudic-actions");
const eudicRetry = document.getElementById("eudic-retry");
let pendingLogin = null;

function renderEudicStatus(state, message) {
  eudicStatus.dataset.state = state;
  eudicStatus.textContent = message;
  eudicActions.classList.toggle("hidden", state !== "disconnected");
  eudicRetry.classList.toggle("hidden", state !== "unavailable");
  resize();
}

async function refreshEudic(login = false) {
  const request = settingsRequest;
  if (login && !pendingLogin) {
    pendingLogin = window.linloop.eudicLogin().finally(() => { pendingLogin = null; });
  }
  const connecting = Boolean(pendingLogin);
  renderEudicStatus("checking", connecting ? t("eudicPrompt") : t("checking"));
  const state = await (pendingLogin || window.linloop.eudicConnectionStatus()).catch(() => "unavailable");
  if (request !== settingsRequest) return;
  if (state === "connected") {
    renderEudicStatus(state, t("eudicConnected"));
    if (connecting && input.value.trim()) void runRefine();
  } else if (state === "disconnected") {
    renderEudicStatus(state, connecting ? t("eudicInvalid") : "");
  } else {
    renderEudicStatus("unavailable", t("eudicOffline"));
  }
}

document.getElementById("eudic-connect").addEventListener("click", () => refreshEudic(true));
eudicRetry.addEventListener("click", () => refreshEudic());


document.getElementById("settings-save").addEventListener("click", async () => {
  const button = document.getElementById("settings-save");
  button.disabled = true;
  try {
    const next = await window.linloop.setSettings({
      hotkey: hotkeyInput.value,
      dictionaryFirst: document.getElementById("dictionary-first").checked,
      theme: document.querySelector(".theme.on")?.dataset.theme || "auto",
      uiLanguage: activeUILanguage,
    });
    if (!next.hotkeyOk) {
      document.getElementById("preferences").open = true;
      setHotkeyHint("hotkeyInvalid");
      return;
    }
    applyTheme(next.theme);
    applyLanguage(next.uiLanguage);
    updateHotkeyHint(next.hotkey);
    closeSettings();
  } catch (error) { showFieldStatus(modelStatus, error.message || t("saveSettingsFailed")); }
  finally { button.disabled = false; resize(); }
});

document.getElementById("theme-modes").addEventListener("click", async event => {
  const button = event.target.closest(".theme");
  if (!button) return;
  applyTheme(button.dataset.theme);
  await window.linloop.setSettings({ theme: button.dataset.theme });
});

document.getElementById("ui-language-modes").addEventListener("click", async event => {
  const button = event.target.closest(".language");
  if (!button) return;
  const previous = activeUILanguage;
  applyLanguage(button.dataset.uiLanguage);
  try {
    const saved = await window.linloop.setSettings({ uiLanguage: activeUILanguage });
    applyLanguage(saved.uiLanguage);
    await refreshAIStatus();
    void refreshEudic();
  } catch (error) {
    applyLanguage(previous);
    showFieldStatus(modelStatus, error.message || t("saveSettingsFailed"));
  }
});

const aiStatusEl = document.getElementById("ai-status");
const modelSettings = document.getElementById("model-settings") as HTMLFieldSetElement;
const modelSelect = document.getElementById("model-select") as HTMLButtonElement;
const modelPicker = document.getElementById("model-picker");
const modelList = document.getElementById("model-list");

function setPickerOpen(open) {
  modelSelect.setAttribute("aria-expanded", String(open));
  modelList.classList.toggle("hidden", !open);
  resize();
}
modelSelect.addEventListener("click", () => setPickerOpen(modelList.classList.contains("hidden")));
document.addEventListener("click", event => {
  if (!modelList.classList.contains("hidden") && !event.composedPath().includes(modelPicker)) setPickerOpen(false);
});
modelPicker.addEventListener("keydown", event => {
  if (!["ArrowDown", "ArrowUp"].includes(event.key) || event.target === downloadInput) return;
  event.preventDefault();
  setPickerOpen(true);
  const controls = [...modelList.querySelectorAll("button:enabled, summary")].filter(control => control.checkVisibility());
  const index = controls.indexOf(document.activeElement);
  const down = event.key === "ArrowDown";
  const next = index < 0 ? (down ? 0 : controls.length - 1) : index + (down ? 1 : -1);
  controls.at(next % controls.length)?.focus();
});

const modelStatus = document.getElementById("model-status");
const addModelRow = document.getElementById("add-model-row");
const addModel = document.getElementById("add-model");
const downloadInput = document.getElementById("model-download") as HTMLInputElement;
const downloadStatus = document.getElementById("model-download-status");

function modelAction(text, className = "action") {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = text;
  return button;
}

const aiInitialize = modelAction(t("download"));
const setupLater = modelAction(t("notNow"), "action ghost hidden");
aiInitialize.id = "ai-initialize";
setupLater.id = "setup-later";
const defaultActions = document.createElement("div");
defaultActions.className = "model-actions";
defaultActions.append(setupLater, aiInitialize);
setupLater.addEventListener("click", closeSettings);

let aiWorking = false;
let aiStatusRequest = 0;
let selectedModel = "";

function setAIWorking(working) {
  aiWorking = working;
  if (working) modelSettings.disabled = true;
}

function modelKey(name) {
  return name.includes(":") ? name : `${name}:latest`;
}

function modelRow(name) {
  const key = modelKey(name);
  return [...modelList.children].find(row => row.dataset.model === key);
}

function renderModelList(state) {
  const focus = document.activeElement.closest(".model-row");
  const installed = new Map(state.models.map(name => [modelKey(name), name]));
  const entries = new Map();
  for (const model of [
    { name: state.defaultModel, size: state.defaultModelSize },
    ...state.downloadOptions,
    ...state.models.map(name => ({ name })),
    { name: state.model },
    { name: state.pendingModel },
  ]) {
    if (model.name && !entries.has(modelKey(model.name))) entries.set(modelKey(model.name), model);
  }

  modelSelect.value = state.ready ? state.model : "";
  modelSelect.textContent = modelSelect.value || t("chooseModel");
  modelSelect.disabled = false;

  const rows = [];
  const defaultKey = modelKey(state.defaultModel);
  for (const [key, entry] of entries) {
    const downloaded = installed.has(key);
    const row = document.createElement("li");
    row.className = downloaded ? "model-row" : "model-row available";
    row.dataset.model = key;
    const choice = modelAction("", "model-choice");
    choice.disabled = !downloaded;
    choice.value = installed.get(key) || entry.name;
    choice.setAttribute("aria-pressed", String(downloaded && key === modelKey(state.model)));
    const name = document.createElement("span");
    name.className = "model-name";
    name.textContent = choice.value;
    choice.append(name);
    if (key === defaultKey) {
      const badge = document.createElement("span");
      badge.className = "model-default";
      badge.textContent = t("modelDefault");
      choice.append(badge);
    }
    if (entry.size) {
      const size = document.createElement("span");
      size.className = "model-size";
      size.textContent = entry.size;
      choice.append(size);
    }
    row.append(choice);
    if (!downloaded && key === defaultKey) {
      row.append(defaultActions);
    } else if (!downloaded) {
      const label = state.pendingModel && key === modelKey(state.pendingModel) ? t("resumeDownload") : t("download");
      const button = modelAction(label);
      button.dataset.download = entry.name;
      button.disabled = !state.installed;
      button.setAttribute("aria-label", `${label} ${entry.name}`);
      row.append(button);
    } else {
      const active = key === modelKey(state.model);
      const button = modelAction(t("modelDelete"), "action ghost model-delete");
      button.dataset.delete = choice.value;
      button.disabled = active || aiWorking;
      if (active) button.title = t("modelSwitchFirst");
      button.setAttribute("aria-label", active
        ? `${choice.value}. ${button.title}`
        : t("modelDeleteAria", { model: choice.value }));
      row.append(button);
    }
    rows.push(row);
  }
  modelList.replaceChildren(...rows, addModelRow);
  if (focus) modelRow(focus.dataset.model)?.querySelector("button:enabled:not(.hidden)")?.focus();
}

function guideModelRecovery(state, focus) {
  let message;
  let control;
  if (state.ready) {
    message = t("selectedModelReady");
  } else if (state.models.length) {
    message = t("selectInstalledModel");
    control = modelSelect;
  } else if (defaultSetupRequest != null) {
    message = t("downloadToCheckDraft", { model: state.defaultModel, size: state.defaultModelSize });
    if (!state.installed) message += t("setupAlsoDownloadsOllama");
    control = aiInitialize;
  } else if (!state.installed) {
    message = t("downloadDefaultForOllama");
    control = aiInitialize;
  } else {
    message = t("downloadThenSelect");
    control = modelRow(state.pendingModel || state.model)?.querySelector("button:enabled");
  }
  showFieldStatus(modelStatus, message);
  if (focus && control) {
    setPickerOpen(true);
    control.focus();
  }
}

async function refreshAIStatus(focusRecovery = false) {
  const id = ++aiStatusRequest;
  try {
    const state = await window.linloop.aiStatus();
    if (id !== aiStatusRequest) return;
    selectedModel = state.model;
    aiStatusEl.textContent = state.message;
    modelSettings.disabled = aiWorking || state.busy;
    addModelRow.classList.toggle("hidden", !state.allowCustomModels);
    downloadInput.disabled = !state.installed;
    addModel.querySelector("button").disabled = !state.installed;
    defaultSetupRequest = !state.ready && !state.models.length && !state.pendingModel
      && state.model === state.defaultModel ? modelRecoveryRequest : null;
    const offerDefaultSetup = defaultSetupRequest != null && !modelSettings.disabled;
    setupLater.classList.toggle("hidden", !offerDefaultSetup);
    aiInitialize.textContent = state.resumable ? t("continueSetup") : offerDefaultSetup ? t("downloadDefaultModel") : t("download");
    aiInitialize.setAttribute("aria-label", state.resumable
      ? t("continueSetup")
      : offerDefaultSetup ? t("downloadDefaultModelAria", { model: state.defaultModel }) : t("download"));
    renderModelList(state);
    updateDownloadProgress(state.message, state.busy && !state.operation.startsWith("delete:"));
    if (modelRecoveryRequest != null) guideModelRecovery(state, focusRecovery);
  } catch (error) {
    if (id !== aiStatusRequest) return;
    aiStatusEl.textContent = error.message;
    modelSettings.disabled = true;
  }
  resize();
}
function useChangedModel() {
  ++inflight;
  clearTimeout(timer);
  resetAssist();
  if (input.value.trim()) schedule();
}
async function selectModel(choice) {
  if (!choice || aiWorking) return;
  setPickerOpen(false);
  modelSelect.focus();
  if (choice === modelSelect.value) return;
  const request = settingsRequest;
  setAIWorking(true);
  try {
    await window.linloop.setSettings({ model: choice });
    if (request === settingsRequest) {
      showFieldStatus(downloadStatus, "");
    }
    modelRecoveryRequest = null;
    showFieldStatus(modelStatus, "");
    useChangedModel();
  } catch (error) {
    showFieldStatus(modelStatus, error.message);
  } finally {
    aiWorking = false;
    await refreshAIStatus();
    if (request === settingsRequest) modelSelect.focus();
  }
  resize();
}
function updateDownloadProgress(message, active = true) {
  const bar = document.getElementById("model-progress") as HTMLProgressElement;
  if (!bar) return;
  bar.classList.toggle("hidden", !active);
  const percent = /(\d+)%/.exec(message);
  if (percent) { bar.max = 100; bar.value = Number(percent[1]); }
  else bar.removeAttribute("value");
}
window.linloop.onAIProgress(progress => {
  if (progress.action === "delete") return;
  updateDownloadProgress(progress.message);
  showFieldStatus(downloadStatus, `${progress.model}: ${progress.message}`);
  resize();
});
aiInitialize.addEventListener("click", async () => {
  if (aiWorking) return;
  const draftRequest = defaultSetupRequest;
  setAIWorking(true);
  setupLater.classList.add("hidden");
  showFieldStatus(downloadStatus, "");
  let ready = false;
  let failure = "";
  try { ready = (await window.linloop.initializeAI()).ready; }
  catch (error) { failure = error.message; }
  finally {
    setAIWorking(false);
    updateDownloadProgress("", false);
    showFieldStatus(downloadStatus, failure);
    await refreshAIStatus();
  }
  if (!ready || draftRequest == null || draftRequest !== inflight) return;
  if (shell.classList.contains("settings-open")) {
    if (modelRecoveryRequest !== draftRequest) return;
    closeSettings();
  }
  runRefine();
});
async function downloadModel(model) {
  if (aiWorking || !model) return;
  setAIWorking(true);
  showFieldStatus(downloadStatus, "");
  let downloaded = false;
  try {
    await window.linloop.downloadModel(model);
    downloaded = true;
    const current = modelKey(model) === modelKey(selectedModel);
    showFieldStatus(downloadStatus, current
      ? t("modelDownloaded", { model })
      : t("modelDownloadedSelect", { model }));
  } catch (error) { showFieldStatus(downloadStatus, error.message); }
  finally {
    setAIWorking(false);
    updateDownloadProgress("", false);
    await refreshAIStatus();
  }
  return downloaded;
}
async function removeModel(model) {
  if (aiWorking || !model) return;
  setAIWorking(true);
  showFieldStatus(downloadStatus, `${model}: ${t("deletingModel")}`);
  resize();
  try {
    await window.linloop.deleteModel(model);
    showFieldStatus(downloadStatus, "");
  } catch (error) {
    showFieldStatus(downloadStatus, error.message);
  } finally {
    setAIWorking(false);
    await refreshAIStatus();
  }
}
modelList.addEventListener("click", event => {
  const choice = event.target.closest(".model-choice:enabled");
  if (choice) selectModel(choice.value);
  const remove = event.target.closest("button[data-delete]");
  if (remove) removeModel(remove.dataset.delete);
  const button = event.target.closest("button[data-download]");
  if (button) downloadModel(button.dataset.download);
});
document.getElementById("add-model-form").addEventListener("submit", async event => {
  event.preventDefault();
  if (await downloadModel(downloadInput.value.trim())) downloadInput.value = "";
});
applyLanguage(activeUILanguage);
window.linloop.getSettings().then(settings => {
  applyTheme(settings.theme);
  updateHotkeyHint(settings.hotkey);
  applyLanguage(settings.uiLanguage);
});

window.linloop.onFocusInput(closeSettings);
resize();
input.focus();
