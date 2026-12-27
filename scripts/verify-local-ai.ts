import assert from "node:assert/strict";
import { mkdtempSync, rmSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
const { LocalAI, DEFAULT_MODEL, DOWNLOAD_OPTIONS, parseModel, downloadVerified } = require("../src/main/local-ai");
const ollama = require("../src/main/ollama");

async function run() {
  const root = mkdtempSync(join(tmpdir(), "linloop-local-ai-"));
  const originalFetch = globalThis.fetch;
  const ai = new LocalAI(root);
  try {
    const mlx = process.platform === "darwin" && process.arch === "arm64";
    const extra = mlx ? "qwen3.5:0.8b-nvfp4" : "qwen3:0.6b";
    const modelEntry = (name, format = mlx ? "safetensors" : "gguf", runner?: string) => ({ name, details: { format, runner } });
    assert.equal(DEFAULT_MODEL, mlx ? "qwen3.5:4b-nvfp4" : "qwen2.5:0.5b");
    assert.equal(parseModel(extra).provider, "ollama");
    if (mlx) assert.throws(() => parseModel("qwen2.5:0.5b"), /Ollama MLX/);
    for (const value of ["", "../bad", "-bad", "/tmp/model", "https://example.com/model", "bad;command", "user/model", "mlx-community/Qwen2.5-0.5B-Instruct-4bit", "registry.example.com/library/model"]) {
      assert.throws(() => parseModel(value), /Ollama library/);
    }
    assert.equal(ai.environment().ELECTRON_RUN_AS_NODE, undefined);
    let running = false, starts = 0, runtimeInstalls = 0;
    const entries = [modelEntry(DEFAULT_MODEL)];
    ai.ollamaBinary = () => "/already-installed/ollama";
    ai.models = async () => running ? [...entries] : null;
    ai.launch = () => { starts++; running = true; return { exited: false, child: { kill() {} } }; };
    const state = await ai.status(DEFAULT_MODEL);
    assert.equal(state.ready, true, 'A stopped service must not hide its already installed models');
    assert.equal(starts, 1);
    assert.equal(state.allowCustomModels, !mlx);
    if (mlx) assert.deepEqual(state.downloadOptions, DOWNLOAD_OPTIONS);
    else assert.deepEqual(state.downloadOptions.map(option => option.name), ["qwen3:0.6b", "qwen3:1.7b"]);
    writeFileSync(join(root, "pending.json"), JSON.stringify({ key: "initialize" }));
    const interruptedSetup = await ai.status();
    assert.equal(interruptedSetup.resumable, true);
    assert.equal(interruptedSetup.pendingModel, "");
    if (mlx) {
      entries.push(modelEntry(extra, "gguf", "ggml"));
      entries.push(modelEntry("qwen2.5:0.5b", "gguf"));
      assert.deepEqual((await ai.status()).models, [DEFAULT_MODEL]);
      await assert.rejects(ai.requireModel(extra), /Download/);
      await assert.rejects(ai.downloadModel(extra), /incompatible format/);
      entries.splice(1);
    }
    let pulls = 0, deletions = 0;
    globalThis.fetch = (async (url, options) => {
      if (String(url).endsWith("/api/delete")) {
        assert.equal(options.method, "DELETE");
        const body = JSON.parse(options.body);
        assert.equal(body.model, extra);
        deletions++;
        entries.splice(entries.findIndex(entry => entry.name === extra), 1);
        return Response.json({ success: true });
      }
      assert.ok(String(url).endsWith("/api/pull"));
      assert.equal(options.method, "POST");
      const body = JSON.parse(options.body);
      assert.equal(body.model, `registry.ollama.ai/library/${extra}`);
      pulls++;
      entries.push(modelEntry(extra));
      return new Response('{"status":"success"}\n');
    }) as typeof fetch;
    await ai.setup(DEFAULT_MODEL);
    assert.equal(pulls, 0, 'Repeat initialization must not pull a cached default model');
    ai.installRuntime = async () => { runtimeInstalls++; throw new Error('Runtime installation is forbidden in model download'); };
    await ai.downloadModel(extra);
    assert.equal(runtimeInstalls, 0);
    assert.equal(pulls, 1);
    await ai.downloadModel(extra);
    assert.equal(pulls, 1, 'An existing added model must also skip the pull');
    await assert.rejects(ai.requireModel(mlx ? "qwen3.5:2b-nvfp4" : "qwen3:8b"), /Download/);
    assert.equal(pulls, 1, 'Selecting a missing model must never download it');
    assert.equal(await ai.requireModel(extra), extra);
    await ai.deleteModel(extra);
    assert.equal(deletions, 1);
    assert.equal((await ai.models()).some(entry => entry.name === extra), false);
    await assert.rejects(ai.deleteModel(extra), /not installed/);
    entries.push(modelEntry(extra));
    assert.throws(() => ai.setup(extra), /default model/);

    const missing = new LocalAI(root);
    missing.ollamaBinary = () => undefined;
    missing.models = async () => null;
    missing.installRuntime = async () => { runtimeInstalls++; };
    await assert.rejects(missing.downloadModel(extra), /set up Ollama first/);
    assert.equal(runtimeInstalls, 0, 'Adding a model before setup must not install Ollama');

    const bytes = Buffer.from("a verified runtime archive");
    const release = { url: "https://fixture/runtime", sha256: createHash("sha256").update(bytes).digest("hex") };
    const target = join(root, "runtime.tgz");
    await downloadVerified(release, target, () => {}, async () => new Response(bytes));
    assert.ok(existsSync(target));
    await assert.rejects(downloadVerified({ ...release, sha256: "bad" }, target, () => {}, async () => new Response(bytes)), /checksum/);
    assert.equal(existsSync(target + ".partial"), false);
    globalThis.fetch = (async () => Response.json({ models: [{ name: "other-model" }] })) as typeof fetch;
    await assert.rejects(ollama.resolveModel("http://fixture", "selected-model"), /selected model is not installed/);
    globalThis.fetch = originalFetch;
    const store = require("../src/main/store");
    const legacy = join(root, "legacy");
    await store.init(legacy);
    store.saveItems([{ kind: "word", term: "nonetheless" }]);
    const SQL = await require("sql.js")({ locateFile: () => require.resolve("sql.js/dist/sql-wasm.wasm") });
    const file = join(legacy, "linloop.sqlite");
    const db = new SQL.Database(readFileSync(file));
    db.run("UPDATE settings SET value = ? WHERE key = 'model'", ["mlx-community/Qwen2.5-0.5B-Instruct-4bit"]);
    writeFileSync(file, Buffer.from(db.export())); db.close();
    await store.init(legacy);
    assert.equal(store.getSettings().model, DEFAULT_MODEL, 'An older MLX selection must migrate to the official Ollama default');
    assert.equal(store.listItems()[0].term, "nonetheless", 'Migration must preserve vocabulary');
    if (mlx) {
      const previous = new SQL.Database(readFileSync(file));
      previous.run("UPDATE settings SET value = 'qwen2.5:0.5b' WHERE key = 'model'");
      writeFileSync(file, Buffer.from(previous.export())); previous.close();
      await store.init(legacy);
      assert.equal(store.getSettings().model, DEFAULT_MODEL, 'A GGUF selection must migrate on Apple Silicon');
      store.setSettings({ model: extra });
      await store.init(legacy);
      assert.equal(store.getSettings().model, extra, 'A supported MLX selection must survive restart');
    }
    console.log("PASS: official-library-only downloads, existing runtime and model reuse, stopped service detection, separate initialization, model download and deletion, cached download skip, missing-model selection, and runtime checksums");
  } finally { globalThis.fetch = originalFetch; ai.stop(); rmSync(root, { recursive: true, force: true }); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
