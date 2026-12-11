# contextcards

ContextCards 的本地命令行工具 `ctx`。它把这台电脑上的 AI 工具（Codex、Claude Code、Gemini CLI、Antigravity、OpenCode、Cursor）连接到你自己部署的 ContextCards 服务器，并把新的 AI 会话在本机脱敏后上传，由云端整理成档案。

服务器部署和完整说明见 https://github.com/itsmaiGe/contextcards

```bash
npx contextcards connect https://你的服务器地址 --token cc_xxxxxxxx
npx contextcards status
npx contextcards set-url https://新的地址
npx contextcards disconnect
```

需要 Node.js 22.13 或更新版本，无其他依赖。
