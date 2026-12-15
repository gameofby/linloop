const fs = require("fs");
const path = require("path");
const initSqlJs = require("sql.js");
const { DEFAULT_MODEL, parseModel } = require("./local-ai");
const { DEFAULT_UI_LANGUAGE, normalizeUILanguage } = require("../shared/i18n");

const DEFAULTS = {
  hotkey: "CommandOrControl+Shift+L",
  model: DEFAULT_MODEL,
  theme: "auto",
  dictionaryFirst: "true",
  uiLanguage: DEFAULT_UI_LANGUAGE,
};

let db;
let dbPath;

function all(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}

function run(sql, params = []) {
  db.run(sql, params);
}

async function init(userDataDir) {
  const dir = userDataDir || require("electron").app.getPath("userData");
  dbPath = path.join(dir, "linloop.sqlite");
  const wasmPath = require.resolve("sql.js/dist/sql-wasm.wasm");
  const SQL = await initSqlJs({ locateFile: () => wasmPath });

  db = fs.existsSync(dbPath) ? new SQL.Database(fs.readFileSync(dbPath)) : new SQL.Database();
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL,
      term TEXT NOT NULL,
      note TEXT,
      example TEXT,
      created_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_items_kind_term ON items(kind, term);
  `);

  for (const [key, value] of Object.entries(DEFAULTS)) {
    run("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)", [key, value]);
  }
  const previousModel = all("SELECT value FROM settings WHERE key = 'model'")[0]?.value;
  try { parseModel(previousModel); }
  catch { run("UPDATE settings SET value = ? WHERE key = 'model'", [DEFAULT_MODEL]); }
  persist();
}

function persist() {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  fs.writeFileSync(dbPath, Buffer.from(db.export()));
}

function getSetting(key) {
  const rows = all("SELECT value FROM settings WHERE key = ?", [key]);
  return rows.length ? rows[0].value : DEFAULTS[key] ?? "";
}

function setSetting(key, value) {
  run(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    [key, String(value)]
  );
  persist();
}

function getSettings() {
  const theme = getSetting("theme");
  return {
    hotkey: getSetting("hotkey"),
    model: getSetting("model"),
    dictionaryFirst: getSetting("dictionaryFirst") !== "false",
    theme: ["auto", "dark", "light"].includes(theme) ? theme : "auto",
    uiLanguage: normalizeUILanguage(getSetting("uiLanguage")),
  };
}

function setSettings(partial) {
  if (partial.model != null) partial = { ...partial, model: parseModel(partial.model).model };
  for (const [key, value] of Object.entries(partial)) {
    if (value != null && Object.prototype.hasOwnProperty.call(DEFAULTS, key)) {
      setSetting(key, key === "uiLanguage" ? normalizeUILanguage(value) : value);
    }
  }
  return getSettings();
}

function listItems() {
  return all("SELECT id, kind, term, note, example, created_at FROM items ORDER BY created_at DESC");
}

function itemsByKind() {
  const grouped = { word: [], pattern: [], collocation: [] };
  for (const item of listItems()) {
    if (grouped[item.kind]) grouped[item.kind].push(item);
  }
  return grouped;
}

function saveItems(items) {
  const now = new Date().toISOString();
  const saved = [];
  for (const item of items) {
    const kind = item.kind;
    const term = String(item.term || "").trim();
    if (!["word", "pattern", "collocation"].includes(kind) || !term) continue;
    run(
      `INSERT INTO items (kind, term, note, example, created_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(kind, term) DO UPDATE SET
         note = COALESCE(excluded.note, items.note),
         example = COALESCE(excluded.example, items.example)`,
      [kind, term, item.note || "", item.example || "", now]
    );
    saved.push({ kind, term, note: item.note || "", example: item.example || "" });
  }
  persist();
  return saved;
}

module.exports = { init, getSettings, setSettings, listItems, itemsByKind, saveItems };
