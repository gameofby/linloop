<p align="center">
  <img src="build/icon.png" width="112" height="112" alt="Linloop icon">
</p>

<h1 align="center">Linloop</h1>

<p align="center">Use English and French ∞ Correct mistakes</p>

<p align="center">
  English · <a href="README.md">简体中文</a>
</p>

https://github.com/user-attachments/assets/04501607-c040-4d21-83a1-fe0680f22ac0

Press `Cmd+Shift+L` while you write. A paper opens above your current app. Write a sentence in English or French and pause. You get a more accurate version and a more natural version.

All models run on your Mac.

## Download

**[Download Linloop](https://github.com/gameofby/linloop/releases/latest)**

Download `Linloop-<version>-mac-arm64.dmg` for Apple Silicon or `Linloop-<version>-mac-x64.dmg` for Intel. Replace `<version>` with the release number. Omit the initial `v`. Linloop needs macOS 14 or newer. Open the installer and move Linloop to Applications.

## Use

1. Open Linloop. Press `Cmd+Shift+L` to open the editor.
2. Write in English or French. Pause for 0.5 seconds to see **Grammar** and **Refine**.
3. Select **Copy**. Paste the result into your document.

Press `Cmd+Enter` to check the text immediately. Press `Cmd+Shift+Enter` to copy the Refine result. The interface uses Chinese by default. You can change it to English or Français at any time.

Linloop hides its Dock icon at startup. Click the L in the macOS menu bar to open the editor. Press `Esc` to hide the window. To quit, right-click the menu bar icon and select **Quit Linloop**.

## Eudic

1. Click the gear and go to **Settings → Plugins → Eudic**. If you see **Connected**, go to step 3.
2. Select **Get Eudic token**, then **Connect Eudic**. Paste the token into the macOS dialog and save it.
3. Enter one English or French word. Select **Save to Eudic as unknown** to add it to the default studylist for that language with one star. When you check a sentence, Linloop lists matching studylist words below each result.

Eudic needs an internet connection. Linloop sends single-word queries to Eudic. It compares the results with your studylists on your Mac.

## Features

- **Grammar:** Fix spelling and grammar.
- **Refine:** Make the wording more natural. Keep the meaning. Do not summarize.
- **Chinese translations:** Each English or French result has a Chinese translation.
- **Automatic language detection:** Write in English or French. Linloop identifies the language.
- **Local inference:** Linloop uses Ollama and local models. It checks sentences on your Mac.
- **macOS tools:** English dictionary, system speech, Markdown editing, and live results.

## Local AI

On first use, Linloop helps you download Ollama and the default model. The default model is about 4 GB on Apple Silicon and about 398 MB on Intel.

Open the list in **Settings → Model**. Select **Download** next to a model. After the download, click the model name to use it. To remove the active model, select a different model first. Then click **Delete**. The model disappears from the installed list when deletion finishes. The progress bar shows setup and downloads only. On Apple Silicon, you can also download smaller Qwen models. On Intel, you can add models from the official Ollama library. Linloop downloads models only from the official Ollama library.

This is a prototype. It does not synchronize data between devices.

## Build on a Mac

Install Bun, rustup, and the Xcode Command Line Tools. Run these commands in the repository root. The build compiles the Eudic CLI for both architectures.

```sh
rustup toolchain install 1.90.0 --profile minimal --target aarch64-apple-darwin,x86_64-apple-darwin
bun install --frozen-lockfile
node node_modules/electron/install.js
bun run verify:eudic
bun run dist:mac
```

Find the installers in `dist/`. GitHub Actions checks both apps and their bundled Eudic tools before it publishes the two DMG files listed above.
