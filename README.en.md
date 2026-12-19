<p align="center">
  <img src="build/icon.png" width="112" height="112" alt="Linloop icon">
</p>

<h1 align="center">Linloop</h1>

<p align="center">Use English and French ∞ Correct mistakes</p>

<p align="center">
  English · <a href="README.md">简体中文</a>
</p>

https://github.com/user-attachments/assets/04501607-c040-4d21-83a1-fe0680f22ac0

Linloop is a macOS desktop app for English and French writing. Use a keyboard shortcut to open a paper-style editor above your current app. Write a word, sentence, or paragraph to get one grammar correction and one natural rewrite. Linloop uses [Ollama](https://ollama.com) for local inference and downloads models only from its official library.

This project is a prototype. It supports English and French writing. It does not synchronize data between devices.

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

macOS is the only supported platform. New releases contain a Mac installer only.

When you first use Grammar or Refine without a model, Linloop can set up local AI for you. See [Set up local AI](#set-up-local-ai).

The macOS installers use ad-hoc signatures. They do not have Apple notarization. Gatekeeper can block a downloaded copy. If you trust the copy, try to open it. Then use **System Settings → Privacy & Security → Open Anyway**, if available.

## Set up local AI

If Grammar or Refine needs the default model and Linloop finds no supported local models, Settings opens the Model dropdown and shows the recommended model and its download size. Select **Download default model** to install Ollama if needed and download the model. Linloop uses the model to check your draft automatically when setup finishes. Select **Not now** to return to your draft before the download starts.

To set up from Settings directly:

1. Select the gear icon beside the input.
2. Open the **Model** dropdown. Select **Download** next to the default model to install Ollama if needed and download the model.
3. Wait for **Ready**. If the default model is already installed, its row has a selection control. Linloop reuses the installed runtime and model.

Setup shows a live progress bar. Runtime downloads show the percentage and downloaded size. Model downloads show the current layer percentage and downloaded size. If setup stops, select **Continue setup** next to the default model. For an interrupted download of another model, select **Resume download** next to that model. Linloop continues the remaining download when setup starts again. Keep the local AI data to keep this progress.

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

Linloop can reuse an Ollama installation on your Mac. When Linloop quits, it stops only the processes that it started. It does not stop external services. The runtime is installed on demand and is not included in the app installer.

On Apple Silicon, Linloop uses only the listed Ollama MLX models. When you upgrade, an unsupported model selection resets to the default. Linloop keeps existing model files, hotkeys, themes, dictionary options, and stored vocabulary.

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
