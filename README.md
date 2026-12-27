<p align="center">
  <img src="build/icon.png" width="112" height="112" alt="Linloop 图标">
</p>

<h1 align="center">Linloop</h1>

<p align="center">用英语和法语 ∞ 改正错误</p>

<p align="center">
  简体中文 · <a href="README.en.md">English</a>
</p>

https://github.com/user-attachments/assets/04501607-c040-4d21-83a1-fe0680f22ac0

写作时，按 `Cmd+Shift+L`，在当前应用上方打开一张纸。输入英语或法语句子，停一下，就能看到更准确的版本，以及更自然的表达。

所有模型都在你的 Mac 上运行。

## 下载

**[下载 Linloop](https://github.com/gameofby/linloop/releases/latest)**

Apple Silicon Mac 下载 `Linloop-<version>-mac-arm64.dmg`，Intel Mac 下载 `Linloop-<version>-mac-x64.dmg`。将 `<version>` 替换为发布标签去掉开头 `v` 后的版本号。需要 macOS 14 或更新版本。打开安装包，将 Linloop 拖进“应用程序”。

## 使用

1. 启动 Linloop，按 `Cmd+Shift+L` 打开编辑器。
2. 输入英语或法语。停止输入 0.5 秒后，查看“语法纠正”和“优化表达”。
3. 点击“复制”，把结果粘贴到你要写作的地方。

按 `Cmd+Enter` 立即检查；按 `Cmd+Shift+Enter` 复制优化表达。界面默认使用中文，也可以随时切换为 English 或 Français。

Linloop 启动后会隐藏程序坞图标。点击 macOS 菜单栏中的 L 图标可以打开编辑器。按 `Esc` 隐藏窗口。要退出，请右键点击菜单栏图标，选择**退出 Linloop**。

## 欧路生词本

1. 点击齿轮，打开**设置 → 插件 → Eudic**。如果显示**已连接**，可以直接查词。
2. 点击**获取欧路令牌**，再点击**连接欧路**。在 macOS 对话框中粘贴令牌并保存。
3. 输入一个英语或法语单词。点击**加入欧路生词本（不认识）**，将它以一星存入对应语言的默认生词本。检查句子时，Linloop 会在每条结果下方列出生词本中匹配的词。

欧路需要联网。Linloop 会向欧路发送你查询的单词，并在本机将结果与生词本进行匹配。

## 功能

- **语法纠正**：修正拼写和语法错误。
- **优化表达**：让句子更自然，保留原意，不做摘要。
- **中文翻译**：每条英文或法文结果下方都有中文。
- **自动识别**：直接输入英语或法语，Linloop 会自动识别。
- **本地运行**：使用 Ollama 和本地模型，在 Mac 上检查句子。
- **macOS 工具**：英语词典、系统朗读、Markdown 编辑和实时结果。

## 本地 AI

首次需要时，Linloop 会引导你下载 Ollama 和默认模型。Apple Silicon 默认模型约 4 GB，Intel 默认模型约 398 MB。

在**设置 → 模型**中展开列表。点击模型旁的**下载**，下载完成后点击名称切换模型。要删除当前模型，请先切换到另一个模型，再点击**删除**。删除完成后，该模型会从已安装列表中消失。进度条只在安装和下载时显示。Apple Silicon 还可以下载较小的 Qwen 模型；Intel 可以添加 Ollama 官方模型库中的模型。Linloop 只从 Ollama 官方模型库下载模型。

当前为原型版本，不跨设备同步。

## 在 Mac 上构建

安装 Bun、rustup 和 Xcode 命令行工具。在仓库根目录运行以下命令。构建脚本会为两种架构编译欧路命令行工具。

```sh
rustup toolchain install 1.90.0 --profile minimal --target aarch64-apple-darwin,x86_64-apple-darwin
bun install --frozen-lockfile
node node_modules/electron/install.js
bun run verify:eudic
bun run dist:mac
```

安装包位于 `dist/`。GitHub Actions 检查两个应用和内置的欧路工具后，发布上面列出的两个 DMG 文件。
