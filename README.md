<p align="center">
  <img src="build/icon.png" width="112" height="112" alt="Linloop icon">
</p>

<h1 align="center">Linloop</h1>

<p align="center">Use English and French ∞ Correct mistakes</p>

<p align="center">
  English · <a href="README.zh-CN.md">简体中文</a>
</p>

https://github.com/user-attachments/assets/04501607-c040-4d21-83a1-fe0680f22ac0

Linloop is a macOS desktop app for English and French practice. Use a keyboard shortcut to open a paper-style editor above your current app. Write a word, sentence, or paragraph to get one grammar correction and one natural rewrite. Linloop uses [Ollama](https://ollama.com) for local inference and downloads models only from its official library.

This project is a prototype. It supports English and French practice. It does not synchronize data between devices.

## Features

- **Model dropdown:** Open the Model dropdown in Settings to select an installed model. Models available for download appear in gray with a Download button in the same row. Initial setup prepares Ollama and the default model.
- **Qwen defaults:** Apple Silicon uses the Ollama MLX model `qwen3.5:4b-nvfp4`. Intel uses `qwen2.5:0.5b`. Linloop downloads models from the official Ollama library.
- **Compact controls:** Playback and settings align with the first input line. Settings replace the editor. Preferences starts collapsed.
- **Interface language:** The interface uses Chinese by default. Open **Preferences** to select 中文, English, or Français. All built-in interface text changes immediately, and Linloop saves the selection. Input language detection is automatic and separate from the interface language.
- **Paper editor:** Write on plain paper with a standard text font. Input and results use the same Markdown document style. Select Cream, White, or Dark in settings. Cream is the default, with a faint warm tint.
- **Markdown:** Edit Markdown source in the input. Move focus out of the input to see formatted headings, lists, emphasis, and code. Click the formatted input to edit it again. Results, translations, notes, and the Grammar and Refine headings use rendered Markdown. Raw HTML stays as text. Links show their labels without navigation; images show their descriptions. Copy preserves the result source.
- **Paragraph input:** Press Enter for a new line. After a 0.5-second pause, Linloop generates results below your writing. The window expands to show the initial **Generating…** status in full. Each request replaces the previous output; late responses from older requests do not replace current results. Long drafts and the paper can scroll.
- **Automatic language:** Linloop detects English or French for each input with the macOS language recognizer. Grammar and Refine stay in the detected language. Short or shared words can be ambiguous; a sentence gives the recognizer more context.
- **Grammar:** Correct spelling and grammar. The Chinese interface shows this section as **语法纠正**.
- **Refine:** Improve wording without summarizing. The prompt requires all facts, questions, time qualifiers, and negations to remain. If the input needs no change, the result can stay the same. A missing question mark or underscore identifier triggers one retry; a repeated failure shows an error. These checks do not verify all changes in meaning. For English input, the model uses stored words, sentence patterns, and common word combinations as context.
- **Results as they arrive:** Read each result while the model generates it. The model name appears as a tiny note at the bottom right.
- **Copy results:** Select **Copy** beside a result to copy the result text. Then paste it into another app.
- **macOS Dictionary (English only):** Look up a word or fixed expression first. Read a short entry with Chinese translations. If no entry is available, Linloop uses the selected local model.
- **macOS speech:** Select the speaker icon beside the input or a result to hear it. Speech uses a macOS voice and works without a network connection. Select the stop icon to stop speech. Speech also stops when the window closes or hides.
- **Dictionary pronunciation:** Select the dictionary word, phonetic text, or speaker icon to hear the English word with the macOS system voice. Select it again to stop.
- **Window access:** Starting Linloop opens the paper with a blinking text cursor in the input. Open or focus the window with `Cmd+Shift+L`. Opening the window from the Dock or shortcut returns to the input, ready to type. It stays visible when you click elsewhere or switch to a full-screen app.
- **Chinese translations:** Read the Chinese translation below each English or French result. Linloop requests a missing translation again. If that request fails, it shows an error below the result text.

## Install

Download the installer for your Mac from the [latest release](https://github.com/gameofby/linloop/releases/latest):

- Apple Silicon: `Linloop-<version>-mac-arm64.dmg`
- Intel: `Linloop-<version>-mac-x64.dmg`

Replace `<version>` with the release version without the leading `v`.

Linloop supports macOS 14 or newer on Intel and Apple Silicon. Open the `.dmg` file. Drag **Linloop** into **Applications**.

macOS is the only supported platform. Windows support is suspended. New releases contain a Mac installer only.

When you first use Grammar or Refine without a model, Linloop can set up local AI for you. See [Set up local AI](#set-up-local-ai).

The macOS builds use ad-hoc signatures. They do not have Apple notarization. Gatekeeper can block a downloaded copy. If you trust the copy, try to open it. Then use **System Settings → Privacy & Security → Open Anyway**, if available. See [macOS build checks](#macos-build-checks) for more information.

## Set up local AI

If Grammar or Refine needs the default model and Linloop finds no supported local models, Settings opens the Model dropdown and shows the recommended model and its download size. Select **Download default model** to install Ollama if needed and download the model. Linloop uses the model to check your draft automatically when setup finishes. Select **Not now** to return to your draft before the download starts.

To set up from Settings directly:

1. Select the gear icon beside the input.
2. Open the **Model** dropdown. Select **Download** next to the default model to install Ollama if needed and download the model.
3. Wait for **Ready**. If the default model is already installed, its row has a selection control. Linloop reuses the installed runtime and model.

Setup shows a live progress bar. Runtime downloads show the percentage and downloaded size. Model downloads show the current layer percentage and downloaded size. If setup stops, select **Continue setup** next to the default model. For an interrupted download of another model, select **Resume download** next to that model. Linloop keeps partial runtime downloads and asks Ollama to resume missing model data. A verified runtime archive is reused after an extraction failure. Extraction uses a temporary directory; incomplete files are not used as an installed runtime. A runtime from an older Linloop version is reused only after its service passes a health check. Keep the `local-ai` directory to retain this progress.

On Apple Silicon, the default is [Qwen3.5 4B NVFP4](https://ollama.com/library/qwen3.5:4b-nvfp4), about 4.0 GB. On Intel, the default is [Qwen2.5 0.5B](https://ollama.com/library/qwen2.5:0.5b), about 398 MB. Allow additional space for the runtime. Downloads require an internet connection. Installed models run locally.

If the selected model is missing when Grammar or Refine runs, Linloop opens Settings and keeps your draft. Follow the prompt to select an installed model or download one from the **Model** dropdown. If you set up a model manually, you can close Settings and press `Cmd+Enter` to check your draft again.

### Add or switch a model

1. Open the **Model** dropdown in Settings. On Apple Silicon, the **Add model** rows list the supported smaller MLX models. On Intel, use **Add model** to enter another official Ollama library name.
2. Select **Download** in the model row or in the **Add model** form. Linloop adds the model to the installed choices when the download finishes. Your current selection stays active.
3. Select an installed model to use it. Linloop saves your choice and closes the dropdown.

| Apple Silicon download option | Approximate download size |
| --- | ---: |
| `qwen3.5:2b-mxfp8` | 3.1 GB |
| `qwen3.5:2b-nvfp4` | 2.5 GB |
| `qwen3.5:0.8b-mlx-bf16` | 1.7 GB |
| `qwen3.5:0.8b-mxfp8` | 1.2 GB |
| `qwen3.5:0.8b-nvfp4` | 1.0 GB |

To download a model other than the default model, first set up Ollama. Downloads are restricted to `registry.ollama.ai/library`. Custom namespaces, external registries, URLs, and local paths are not supported. The list shows installed models that Linloop supports on your Mac. There is no service-address setting.

Linloop reuses a local Ollama service at `127.0.0.1:11434` or an installed executable. It can start an existing runtime to check local models without downloading them. If no runtime exists, initial setup installs a pinned, checksum-verified runtime in the Electron `userData` directory under `local-ai`. An app-managed runtime keeps its models there; an existing Ollama installation keeps its own storage. Linloop stops processes it started when it quits and leaves external services running.

The runtime is installed on demand rather than included in the app installer. See [runtime embedding research](docs/research/local-ai-embedding.md) for the size and platform review.

On Apple Silicon, Linloop uses only the listed Ollama MLX models. When you upgrade, an unsupported model selection resets to the default. Linloop keeps existing model files, hotkeys, themes, dictionary options, and stored vocabulary.

For a real network test, run `bun scripts/verify-clean-install.ts`. It installs the official runtime and default model in a separate temporary directory on port `21437`, interrupts each download, restarts the service, and checks inference and repeat setup. It needs internet access and additional disk space. Set `LINLOOP_INSTALL_TEST_CHUNK_MIB=8` to repeat the model interruption after each further 8 MiB. Set `LINLOOP_INSTALL_TEST_ROOT` to the printed test directory to continue that isolated test. The script prints the test directory; remove that directory after the test if you do not need its downloaded files.

## Use Linloop

1. Start Linloop.
2. Press `Cmd+Shift+L`.
3. Write a word, sentence, or paragraph in English or French. Pause for 0.5 seconds. Read the **Grammar** and **Refine** results in the detected language.
4. Select **Copy** beside the result. Paste it into your target app.

Each section has one result, with its Chinese translation below it. Select **Copy** beside **Grammar** or **Refine**, or select the result text. The Copy control briefly shows **Copied**. It uses the same style as the other result controls and does not add a status row. Press Enter to add a new line. Press `Cmd+Enter` to check the text immediately. Press `Cmd+Shift+Enter` to copy the Refine result. If only a grammar result is available, this shortcut copies that result. Arrow keys move the text cursor.

When you type with the macOS Chinese input method, select text from the system candidate window next to the caret. During composition, Escape goes to the input method. Press Escape outside composition to hide the window. Linloop continues to run. While you record a shortcut, Escape cancels shortcut recording. Clicking elsewhere, switching apps, and pressing the global shortcut again do not hide Linloop. To quit, right-click the Linloop icon in the macOS Dock and select **Quit**. Select the Dock icon or press the shortcut to open a hidden or closed window again.

For a dictionary result, select the word, its phonetic text (音标), or the speaker icon to hear the English pronunciation. Select the same control again to stop. This uses the built-in macOS voice and does not require a model server.

To change the keyboard shortcut:

1. Select the gear icon and open **Preferences**.
2. Select the shortcut field. Press a new key combination.
3. Select **Done**.

If the key combination is unavailable, the current shortcut stays active. To restore the default, select the reset arrow beside the shortcut, then **Done**. Move the pointer over the input to see the saved shortcut in a tooltip.

On macOS, allow Accessibility access if the system requests it for the global shortcut.

To move the editor or Settings window, drag any of its four blank margins. You can also drag a section heading in the editor. You can drag it between the Mac display and an extended display. An open hand shows where you can drag. A closed hand shows while you drag.

Select the gear icon to choose an installed model. Open **Preferences** for the interface language, shortcut, dictionary lookup option, or paper theme. The interface uses Chinese by default. Select 中文, English, or Français to change all built-in interface text immediately. Language detection is automatic for each input and for pronunciation. French input uses the selected local model and does not use the English dictionary or stored English word bank. Switch between English and French by writing in the other language. The input has no placeholder or trigger instructions below it.

French speech uses an installed French macOS voice. If no French voice is available, install one in macOS System Settings. English speech uses the system voice.

Linloop stores data in `linloop.sqlite` in the Electron `userData` directory.

## Run from source

Install [Bun](https://bun.sh). Set up local AI through settings as described above. Then run these commands from the repository directory:

```bash
bun install
bun start
```

To check the TypeScript code, run:

```bash
bun run typecheck
```

To check the input caret on launch, input focus during page loading and Dock activation, window focus, full-screen transitions, Escape, and native window controls, run `bun run verify:window`. To check Markdown rendering, source editing, paragraph input, the pause before results, matching fonts, scrolling, translations, copy feedback, and result controls in all three paper themes, run `bun run verify:results`. Run `bun run verify:translation` to check English and French translation recovery, automatic language detection, output replacement, dictionary bypass, and French copy controls through the full app with a local test server. These checks open temporary Electron windows and do not require an installed model. The window check temporarily opens a full-screen test window.

Run `bun run verify:settings` to check the default Chinese interface, live Chinese, English, and French UI labels, hotkey handling, and the saved interface language.

Run `bun run verify:language` to check native detection of English and French, short words, French without accents, Markdown, and language switches.

Run `bun run verify:local-ai` for official-library restrictions, runtime checksums, separate setup and download flows, and installed-model reuse. Run `bun run verify:resume` for interrupted downloads, ignored Range requests, incomplete extraction, and archive reuse after extraction failure. Run `bun run verify:reuse` to confirm that repeat initialization sends no pull request. Run `bun run verify:ai-settings` for compact layout, initialization progress and retry, downloads and direct selection of installed models from the model dropdown, collapsed preferences, four draggable settings margins, and missing-model recovery, including default model confirmation and automatic draft retry. These checks use fixtures and do not download runtimes or models. The Mac release workflow runs type checks and the local AI, resume, and reuse checks before building the installer.

To check macOS speech, run the command below. It plays short speech samples. A model server is not necessary for this check.

```bash
bun run verify:speech
```

## Agent workflow

Matt Pocock’s engineering skills use GitHub Issues in `gameofby/linloop`, the default triage labels, and one root glossary with `docs/adr/` for decisions. See [AGENTS.md](AGENTS.md) and the configuration in [docs/agents](docs/agents).

## Build installers

Install the dependencies before you build an installer:

```bash
bun install
```

On macOS, run:

```bash
bun run dist:mac
```

This command builds both architectures. To build one architecture, run:

```bash
bun run dist:mac:arm64
bun run dist:mac:x64
```

The DMG files are `dist/Linloop-<version>-mac-arm64.dmg` for Apple Silicon and `dist/Linloop-<version>-mac-x64.dmg` for Intel. Replace `<version>` with the version in `package.json` for a local build or the release version without the leading `v` for a GitHub release.

### macOS build checks

The packaging hook in `scripts/sign-mac.cjs` applies ad-hoc signatures to the completed app and its nested code. The project uses electron-builder 25. This version does not support `mac.identity: "-"` directly. The hook supplies the ad-hoc signatures when `mac.identity` is `null`.

An ad-hoc signature does not identify a trusted developer. It does not supply Apple notarization. The release workflow also uses ad-hoc signatures. The `gatekeeperAssess: false` setting controls a build check only. It does not disable Gatekeeper on the user's Mac.

A valid DMG checksum does not prove that Gatekeeper will accept the app. To check a local build, run:

```bash
hdiutil verify "dist/Linloop-<version>-mac-arm64.dmg"
hdiutil verify "dist/Linloop-<version>-mac-x64.dmg"
codesign --verify --deep --strict --verbose=2 dist/mac/Linloop.app
codesign --verify --deep --strict --verbose=2 dist/mac-arm64/Linloop.app
spctl --assess --type execute --verbose=4 dist/mac/Linloop.app
spctl --assess --type execute --verbose=4 dist/mac-arm64/Linloop.app
```

Replace `<version>` with the version in `package.json`. The Intel app is in `dist/mac` and the Apple Silicon app is in `dist/mac-arm64`. An ad-hoc build is expected to fail the `spctl` check, even if signature verification passes.

For a release that passes Gatekeeper, install a **Developer ID Application** certificate. Alternatively, supply `CSC_LINK` and `CSC_KEY_PASSWORD`. Supply these notarization credentials:

- `APPLE_ID`
- `APPLE_APP_SPECIFIC_PASSWORD`
- `APPLE_TEAM_ID`

With electron-builder 25, use these settings for the build:

```bash
CSC_IDENTITY_AUTO_DISCOVERY=true bun run dist:mac \
  -c.mac.identity="YOUR NAME (TEAMID)" \
  -c.mac.hardenedRuntime=true -c.mac.notarize=true \
  -c.forceCodeSigning=true
```

Supply the same credentials and settings in the macOS release workflow before you publish a notarized release. Check the app with `codesign` and `spctl`. Check the attached notarization ticket with:

```bash
xcrun stapler validate path/to/Linloop.app
```

## Publish a release

Release versions use Git tags and `package.json`.

1. Use `patch` for each release. Use `minor` or `major` only when explicitly requested:

   ```bash
   bun run version:bump patch
   ```

   The script updates `package.json`, creates a commit, and creates an annotated tag.

2. Push the commit and the tag. Use the tag that the script prints:

   ```bash
   git push origin HEAD:main vX.Y.Z
   ```

   Replace `vX.Y.Z` with the exact tag printed by the version command.

A tag that matches `v*.*.*` starts the [release workflow](.github/workflows/release.yml). The workflow:

- Sets the `package.json` version from the tag.
- Builds separate macOS apps for Apple Silicon (`arm64`) and Intel (`x64`).
- Uploads both `.dmg` files directly to a draft GitHub Release.
- Publishes the release after both macOS builds pass. A version with `-` is a prerelease.

To build a release manually, open **Actions → Release Builds → Run workflow**. The version input is optional. If it is empty, the workflow uses `package.json`.

Use `vX.Y.Z` tags for releases. Do not use `build-<sha>` tags.
