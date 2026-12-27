import { execFile } from "node:child_process";
import { join } from "node:path";

type Language = "en" | "fr";
type WordStatus = "saved" | "unsaved" | "disconnected" | "unavailable";
type StudylistCache = { expires: number; words: Promise<string[]> };

const WORD = /^[\p{Script=Latin}\p{M}]+(?:['’-][\p{Script=Latin}\p{M}]+)*$/u;
const PAGE_SIZE = 100;
const MAX_PAGE = 50;
const studylists = new Map<Language, StudylistCache>();

function eudicPath() {
  return join(__dirname, "../../native/eudic").replace("/app.asar/", "/app.asar.unpacked/");
}

function run(args: string[], timeout = 35_000): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(eudicPath(), args, { timeout, maxBuffer: 2 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) {
        const reason = /Cannot read Eudic from Keychain|Eudic returned HTTP (?:401|403)\b/.test(stderr)
          ? "disconnected"
          : /Eudic returned HTTP 404\b/.test(stderr) ? "missing" : "unavailable";
        reject(new Error(reason));
      } else {
        resolve(stdout);
      }
    });
  });
}

function wordQuery(value: unknown): string | null {
  return typeof value === "string" && value.length <= 200 && WORD.test(value) ? value : null;
}

function validLanguage(language: unknown): language is Language {
  return language === "en" || language === "fr";
}

function normalize(value: string): string {
  return value.normalize("NFC").toLowerCase().replaceAll("’", "'").replace(/\s+/g, " ").trim();
}

async function wordStatus(word: unknown, language: unknown): Promise<WordStatus> {
  const query = wordQuery(word);
  if (!query || !validLanguage(language)) return "unavailable";
  try {
    const output = await run(["--language", language, "words", "get", "--", query]);
    const response = output ? JSON.parse(output) : null;
    const entry = response?.data ?? response;
    if (!entry) return "unsaved";
    if (typeof entry.word !== "string" || typeof entry.star !== "number") return "unavailable";
    return entry.star > 0 ? "saved" : "unsaved";
  } catch (error) {
    if (error.message === "missing") return "unsaved";
    return error.message === "disconnected" ? "disconnected" : "unavailable";
  }
}

async function saveWord(word: unknown, language: unknown): Promise<WordStatus> {
  const query = wordQuery(word);
  if (!query || !validLanguage(language)) return "unavailable";
  const status = await wordStatus(query, language);
  if (status !== "unsaved") return status;
  studylists.delete(language);
  try {
    // The CLI's add command gives new words one star and preserves existing ratings.
    await run(["--language", language, "words", "add", "0", "--", query]);
    return "saved";
  } catch {
    // The server can accept a write before the CLI receives a response.
    const current = await wordStatus(query, language);
    return current === "unsaved" ? "unavailable" : current;
  } finally {
    studylists.delete(language);
  }
}

async function listRows(language: Language, args: string[]): Promise<unknown[]> {
  const response = JSON.parse(await run(["--language", language, ...args]));
  if (!Array.isArray(response?.data)) throw new Error("Invalid Eudic list.");
  return response.data;
}

async function loadStudyWords(language: Language): Promise<string[]> {
  const categories = await listRows(language, ["studylists", "list"]);
  const ids = new Set<string>(["0"]);
  for (const category of categories) {
    const id = (category as { id?: unknown })?.id;
    if (typeof id === "string" && /^\d+$/.test(id)) ids.add(id);
  }

  const words = new Map<string, string>();
  for (const id of ids) {
    for (let page = 0; page <= MAX_PAGE; page++) {
      const entries = await listRows(language, [
        "words", "list", id, "--page", String(page), "--page-size", String(PAGE_SIZE),
      ]);
      for (const entry of entries) {
        const { word, star } = (entry ?? {}) as { word?: string; star?: number };
        if (typeof word === "string" && normalize(word) && star > 0) words.set(normalize(word), word);
      }
      if (entries.length < PAGE_SIZE) break;
    }
  }
  return [...words.values()];
}

function studyWords(language: Language): Promise<string[]> {
  const previous = studylists.get(language);
  if (previous && previous.expires > Date.now()) return previous.words;
  const cache: StudylistCache = {
    expires: Infinity,
    words: loadStudyWords(language),
  };
  studylists.set(language, cache);
  cache.words.then(
    () => { cache.expires = Date.now() + 2 * 60_000; },
    () => { cache.expires = Date.now() + 30_000; },
  );
  return cache.words;
}

async function matches(texts: unknown, language: unknown): Promise<string[][]> {
  if (!validLanguage(language) || !Array.isArray(texts) || texts.length > 2 ||
      !texts.every(text => typeof text === "string" && text.length <= 100_000)) return [];
  const normalized = texts.map(normalize);
  if (!normalized.some(Boolean)) return [];
  try {
    const results = normalized.map(() => []);
    for (const word of await studyWords(language)) {
      const term = normalize(word).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const token = new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${term}(?![\\p{L}\\p{M}\\p{N}])`, "u");
      normalized.forEach((text, index) => {
        if (token.test(text)) results[index].push(word);
      });
    }
    return results;
  } catch {
    return [];
  }
}

async function connectionStatus() {
  try {
    const status = JSON.parse(await run(["auth", "status"], 10_000));
    return status?.authenticated === true ? "connected" : "disconnected";
  } catch (error) {
    return error.message === "disconnected" ? "disconnected" : "unavailable";
  }
}

async function login() {
  try {
    await run(["auth", "login"], 180_000);
  } catch {
    return "disconnected";
  }
  studylists.clear();
  return connectionStatus();
}

export { connectionStatus, login, matches, saveWord, wordQuery, wordStatus };
