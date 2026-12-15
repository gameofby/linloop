const { execFile } = require("node:child_process");
const { nativeHelperPath } = require("./dictionary");
const { t } = require("../shared/i18n");

async function detectLanguage(text) {
  const value = String(text || "").trim();
  if (!value) return "en";
  return new Promise((resolve, reject) => {
    execFile(nativeHelperPath(), ["--language", value], {
      timeout: 3000, maxBuffer: 1024,
    }, (error, stdout) => {
      if (error) return reject(new Error(t("languageDetectFailed")));
      const language = stdout.trim();
      if (language !== "en" && language !== "fr") {
        return reject(new Error(t("languageDetectFailed")));
      }
      resolve(language);
    });
  });
}

module.exports = { detectLanguage };
