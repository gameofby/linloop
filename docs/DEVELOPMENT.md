# Development

## Run from source

Install [Bun](https://bun.sh). Set up local AI through the app settings. Then run these commands from the repository directory:

```bash
bun install
bun start
```

Check the TypeScript code:

```bash
bun run typecheck
```

## Tests

`bun run verify:window` checks the input caret on launch, input focus during page loading and Dock activation, window focus, full-screen transitions, Escape, and native window controls.

`bun run verify:results` checks Markdown rendering, source editing, paragraph input, the pause before results, matching fonts, scrolling, translations, copy feedback, and result controls in all three paper themes.

`bun run verify:translation` checks English and French translation recovery, automatic language detection, output replacement, dictionary bypass, and French copy controls through the app with a local test server.

These checks open temporary Electron windows. They do not need an installed model. The window check briefly opens a full-screen test window.

`bun run verify:settings` checks the default Chinese interface, live Chinese, English, and French labels, hotkey handling, and the saved interface language.

`bun run verify:language` checks native detection of English and French, short words, French without accents, Markdown, and language switches.

`bun run verify:local-ai` checks official-library restrictions, runtime checksums, separate setup and download flows, and installed-model reuse.

`bun run verify:resume` checks interrupted downloads, ignored Range requests, incomplete extraction, and archive reuse after an extraction failure.

`bun run verify:reuse` confirms that repeat initialization sends no pull request.

`bun run verify:ai-settings` checks the compact layout, initialization progress and retry, downloads and direct selection of installed models from the model dropdown, collapsed preferences, four draggable settings margins, and missing-model recovery. It also checks default model confirmation and automatic draft retry.

These checks use fixtures. They do not download runtimes or models. The macOS release workflow runs type checks and the local AI, resume, and reuse checks before it builds the installer.

Check macOS speech with this command. It plays short speech samples and does not need a model server.

```bash
bun run verify:speech
```

Run the opt-in network test with:

```bash
bun scripts/verify-clean-install.ts
```

The test installs the official runtime and default model in a separate temporary directory on port `21437`. It interrupts each download, restarts the service, and checks inference and repeat setup. The test needs internet access and additional disk space.

Set `LINLOOP_INSTALL_TEST_CHUNK_MIB=8` to repeat the model interruption after each additional 8 MiB. Set `LINLOOP_INSTALL_TEST_ROOT` to the printed test directory to continue that isolated test. The script prints the test directory. Remove that directory after the test if you do not need its downloaded files.

## Agent workflow

Matt Pocock's engineering skills use GitHub Issues in `gameofby/linloop`, the default triage labels, and one root glossary with `docs/adr/` for decisions. See [AGENTS.md](../AGENTS.md) and the configuration in [docs/agents](agents).

## Build installers

Install the dependencies:

```bash
bun install
```

On macOS, build both architectures with:

```bash
bun run dist:mac
```

Build one architecture with:

```bash
bun run dist:mac:arm64
bun run dist:mac:x64
```

The Apple Silicon DMG is `dist/Linloop-<version>-mac-arm64.dmg`. The Intel DMG is `dist/Linloop-<version>-mac-x64.dmg`. For a local build, replace `<version>` with the version in `package.json`. For a GitHub release, replace `<version>` with the release version without the leading `v`.

The macOS release workflow uses GitHub Actions to build and publish both DMGs. Do not build release assets on a local machine when the workflow can build them.

### macOS build checks

The packaging hook in `scripts/sign-mac.cjs` applies ad-hoc signatures to the completed app and its nested code. The project uses electron-builder 25. That version does not support `mac.identity: "-"` directly. The hook applies ad-hoc signatures when `mac.identity` is `null`.

An ad-hoc signature does not identify a trusted developer. It does not supply Apple notarization. The release workflow also uses ad-hoc signatures. The `gatekeeperAssess: false` setting controls a build check only. It does not disable Gatekeeper on the user's Mac.

A valid DMG checksum does not prove that Gatekeeper will accept the app. Check a local build with:

```bash
hdiutil verify "dist/Linloop-<version>-mac-arm64.dmg"
hdiutil verify "dist/Linloop-<version>-mac-x64.dmg"
codesign --verify --deep --strict --verbose=2 dist/mac/Linloop.app
codesign --verify --deep --strict --verbose=2 dist/mac-arm64/Linloop.app
spctl --assess --type execute --verbose=4 dist/mac/Linloop.app
spctl --assess --type execute --verbose=4 dist/mac-arm64/Linloop.app
```

Replace `<version>` with the version in `package.json`. The Intel app is in `dist/mac`. The Apple Silicon app is in `dist/mac-arm64`. An ad-hoc build should fail the `spctl` check, even if signature verification passes.

For a release that passes Gatekeeper, install a **Developer ID Application** certificate. Alternatively, supply `CSC_LINK` and `CSC_KEY_PASSWORD`. Supply these notarization credentials:

- `APPLE_ID`
- `APPLE_APP_SPECIFIC_PASSWORD`
- `APPLE_TEAM_ID`

With electron-builder 25, use these settings:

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

1. Use `patch` for each release. Use `minor` or `major` only when the user explicitly requests it:

   ```bash
   bun run version:bump patch
   ```

   The script updates `package.json`, creates a commit, and creates an annotated tag.

2. Push the commit and the tag. Use the exact tag that the script prints:

   ```bash
   git push origin HEAD:main vX.Y.Z
   ```

   Replace `vX.Y.Z` with the exact tag that the version command prints.

A tag that matches `v*.*.*` starts the [release workflow](../.github/workflows/release.yml). The workflow:

- Sets the `package.json` version from the tag.
- Builds separate macOS apps for Apple Silicon (`arm64`) and Intel (`x64`) on GitHub Actions.
- Uploads both `.dmg` files directly to a draft GitHub Release.
- Publishes the release after both macOS builds pass. A version with `-` is a prerelease.

To build a release manually, open **Actions → Release Builds → Run workflow**. The version input is optional. If it is empty, the workflow uses `package.json`.

Use `vX.Y.Z` tags for releases. Do not use `build-<sha>` tags.
