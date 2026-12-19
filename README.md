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

Apple Silicon Mac 选择 `arm64`，Intel Mac 选择 `x64`。需要 macOS 14 或更新版本。打开安装包，将 Linloop 拖进“应用程序”。

安装包使用临时签名。第一次打开时如果被系统阻止，请前往 **系统设置 → 隐私与安全性 → 仍要打开**。

## 使用

1. 启动 Linloop，按 `Cmd+Shift+L` 打开编辑器。
2. 输入英语或法语。停止输入 0.5 秒后，查看“语法纠正”和“优化表达”。
3. 点击“复制”，把结果粘贴到你要写作的地方。

按 `Cmd+Enter` 立即检查；按 `Cmd+Shift+Enter` 复制优化表达。界面默认使用中文，也可以随时切换为 English 或 Français。

## 功能

- **语法纠正**：修正拼写和语法错误。
- **优化表达**：让句子更自然，保留原意，不做摘要。
- **中文翻译**：每条英文或法文结果下方都有中文。
- **自动识别**：直接输入英语或法语，Linloop 会自动识别。
- **本地运行**：使用 Ollama 和本地模型，草稿不发送到云端。
- **macOS 工具**：英语词典、系统朗读、Markdown 编辑和实时结果。

## 本地 AI

首次需要时，Linloop 会引导你下载 Ollama 和默认模型。Apple Silicon 默认模型约 4 GB，Intel 默认模型约 398 MB。

之后可以在设置中切换已安装的模型。Apple Silicon 还可以下载较小的 Qwen 模型；Intel 可以添加 Ollama 官方模型库中的模型。Linloop 只从 Ollama 官方模型库下载模型。

当前为原型版本，不跨设备同步。
