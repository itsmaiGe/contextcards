# ContextCards

给 AI 用的个人档案库。把你的设备、网络、服务器、服务、项目和工作偏好整理成一份份「现状档案」，存在你自己的 Cloudflare 账号里。Claude Code、Codex、Antigravity、手机上的 ChatGPT / Claude 等都能读到同一份档案，换工具、换设备不用重新交代背景。

- 档案只记**现状**：新配置直接替换旧配置，不堆积聊天记录。每次修改都保留历史版本，可以回滚。
- 整理工作由你指定的模型在云端完成（任意 OpenAI 兼容接口，API Key 只在云端填一次）。
- 本地只做采集和脱敏，不调用模型。

## 工作方式

```
你的电脑                                  你的 Cloudflare（免费版）                模型服务商
┌──────────────────────┐                 ┌────────────────────────────┐          ┌────────────┐
│ Claude Code / Codex  │── MCP 读写 ────▶│ Worker                     │─ 调用 ─▶ │ DeepSeek / │
│ Antigravity …        │                 │  · MCP 接口（3 个工具）     │◀─ 结果 ─ │ OpenAI /   │
│                      │                 │  · 整理队列（每 5 分钟）    │          │ Gemini …   │
│ ctx 采集器（可选）    │── 脱敏后的 ───▶ │  · 网页面板                 │          └────────────┘
│  读会话记录 → 脱敏    │   会话摘录       │ D1 数据库：档案、历史、待确认 │
└──────────────────────┘                 └────────────────────────────┘
手机 ChatGPT / Claude ──── 自定义连接器（OAuth 口令授权）────▲
```

档案有两路来源：

1. **AI 当场提交**：AI 改完东西后调用 `submit_update` 交一段说明，云端合并进对应档案，默认直接生效。
2. **采集器查漏**：`ctx` 采集器在会话静默 3 分钟后，把新增的会话内容压缩、脱敏后上传。云端从中找出没被提交的变更，生成「待确认」建议，你在面板里确认后才生效。

AI 通过 MCP 能用的工具只有三个：`list_cards`（列目录）、`get_cards`（读全文）、`submit_update`（提交变更）。

## 部署到 Cloudflare

需要准备：

- Cloudflare 账号（免费版即可）。**请先开启两步验证**，账号被盗等于档案被拿走。
- Node.js 22.13 或更新版本。
- 一个模型服务的 API Key。整理档案用便宜的模型就够，例如 `deepseek-chat`、`gemini-2.5-flash`、`gpt-5-mini`。

在项目目录运行：

```bash
npm install
npm run setup
```

`setup` 会依次：打开浏览器登录 Cloudflare → 创建 D1 数据库和 KV → 建表 → 部署 Worker → 设置管理口令（可以自己输入，也可以自动生成）。完成后会显示面板网址。

国内网络访问 `*.workers.dev` 不稳定，建议绑定一个托管在同一 Cloudflare 账号下的域名：

```bash
npm run setup -- --domain ctx.example.com
```

这台电脑上的部署信息（数据库 ID、域名）写在 `worker/wrangler.deploy.jsonc`，这个文件不进 git。想不在屏幕上显示口令，可以先设置环境变量 `CONTEXTCARDS_PASSCODE` 再运行 `setup`。以后更新代码后运行 `npm run deploy` 重新部署。

部署后打开面板网址，用管理口令登录，在「设置」里选择模型服务、填写 API Key，点「测试模型连接」。

## 连接电脑

1. 面板 →「设备与连接」→ 填设备名称 →「生成连接命令」。
2. 在那台电脑的终端运行显示的命令：

   ```bash
   npx contextcards connect https://ctx.example.com --token cc_xxxxxxxx
   ```

   （npm 包发布之前，在项目目录里用 `node cli/src/cli.mjs connect ...` 代替 `npx contextcards connect ...`。）

`connect` 会：

- 检测这台电脑上的 AI 工具，逐个询问后写入 MCP 配置：Codex（`~/.codex/config.toml`）、Claude Code（`claude mcp add` 或 `~/.claude.json`）、Gemini CLI（`~/.gemini/settings.json`）、Antigravity（`~/.gemini/config/mcp_config.json` 或 `~/.gemini/antigravity/mcp_config.json`）、OpenCode、Cursor。
- 在各工具的全局说明文件（`~/.codex/AGENTS.md`、`~/.claude/CLAUDE.md`、`~/.gemini/GEMINI.md` 等）末尾加一段说明，告诉 AI 什么时候读档案、什么时候提交变更。所有改动都包在标记里，`ctx disconnect` 能原样去掉。
- 询问是否开启会话采集。开启后只采集**从现在起**的新会话，已有的历史会话不上传（需要补传可以加 `--backfill-days 7`）。
- 安装后台采集服务（macOS 用 launchd，Linux 用 systemd 用户服务）。

已经打开的 AI 工具要重启后才会加载新配置。

## 连接手机或网页上的 AI

在 ChatGPT / Claude 的「连接器（Connectors）」里添加自定义连接器，地址填 `https://你的域名/mcp`。添加时会跳到授权页，输入管理口令并点「允许」。之后在对话里问到你的设备或项目，AI 会自己查档案。

不支持连接器的 AI：在面板里打开档案，点「复制给 AI」，粘贴到对话框。

## 面板

- **待确认**：从会话记录或导入资料中整理出的修改建议，显示和当前版本的差异。可以确认、改一下再确认、或不要。
- **档案**：搜索、查看、编辑、删除；「历史版本」里可以看每一版的差异并回滚。「导入资料」可以上传已有的 `.md` / `.txt` 笔记，整理结果全部先进待确认。
- **最近变更**：档案修改记录和处理队列，失败的条目可以重试。
- **设备与连接**：生成连接命令；每台设备一个令牌，丢了可以单独作废。
- **设置**：模型接口、API Key、是否自动生效、单份档案字数上限、档案语言。

## 命令行

```
ctx connect <地址> --token <令牌>   连接这台电脑
ctx status                          连接和采集状态
ctx collect --dry-run               显示将要上传的内容（不上传）
ctx collect                         立即采集一次
ctx note "说明" [--slug infra/xxx]   手动提交一条变更
ctx list [关键词] / ctx show <编号>   查看档案
ctx ignore <目录>                    这个目录下的会话不再采集
ctx adapters enable hermes          开启 Hermes 会话采集（默认关闭）
ctx service install|uninstall       管理后台采集服务
ctx disconnect                      移除全部配置、后台服务和本地数据
```

会话来源：`codex`、`claude-code`、`antigravity` 默认开启；`hermes` 默认关闭（通常是私人聊天）。

## 数据与安全

- **存在哪里**：档案、历史版本、待确认建议、处理队列存在你自己账号的 D1 数据库；OAuth 授权数据存在 KV。
- **API Key**：用 AES-GCM 加密后存进 D1，密钥由管理口令派生。改了管理口令需要在设置里重新填写 API Key。
- **管理口令**：存在 Worker Secret `ADMIN_PASSCODE` 里。登录失败 10 次后锁定 10 分钟。
- **设备令牌**：数据库只存哈希。令牌明文只在生成时显示一次，保存在本机 `~/.contextcards/config.json`（权限 600）和各 AI 工具的 MCP 配置里。
- **脱敏**：会话内容在本机上传前脱敏一次，云端写入数据库前再脱敏一次，覆盖私钥块、常见 API Key / Token 格式、URL 里的密码、`sshpass -p`、`mysql -p`、`password=` 一类赋值、`密码：xxx` 一类中文写法。规则无法识别所有写法，**不要依赖它保护明文密码**：凭据最好放在密码管理器里，笔记和对话中只写条目名。
- **模型服务商**：脱敏后的会话摘录和档案内容会发送给你在设置里填写的模型服务商。
- **不想上传的项目**：`ctx ignore <目录>`；或者 `connect` 时选择不采集，只用 AI 主动提交。

## 免费额度

个人使用远低于 Cloudflare 免费版上限：Workers 每天 10 万次请求；D1 每天读 500 万行、写 10 万行，容量 5 GB；KV 每天 10 万次读、1000 次写；定时任务每 5 分钟一次。整理档案的模型费用取决于你选的服务，用便宜模型每月通常只要几块钱。

## 卸载

每台电脑上运行 `ctx disconnect`。删除云端：

```bash
cd worker
npx wrangler delete --name contextcards
npx wrangler d1 delete contextcards
npx wrangler kv namespace delete --namespace-id <KV 的 ID>
```

## 开发

```
worker/   Cloudflare Worker（TypeScript）：API、MCP、OAuth、整理队列、面板
cli/      本地命令行 ctx（纯 Node.js，无依赖）：工具配置、会话采集、脱敏
test/     单元测试（脱敏、会话解析、工具配置）
scripts/  setup-cloudflare.mjs、e2e.mjs（本地 Worker + 模拟模型 + MCP 客户端的端到端测试）
```

```bash
npm test            # 单元测试
npm run typecheck   # 类型检查
npm run e2e         # 端到端测试
npm run dev         # 本地运行 Worker（需要 worker/.dev.vars 里写 ADMIN_PASSCODE=...）
```

## 现状与待办

- 已实现：Cloudflare Worker 全部功能、MCP（兼容 2025 与 2026-07-28 协议）、OAuth 连接器授权、命令行与 Codex / Claude Code / Antigravity / Hermes 会话采集、6 种 AI 工具的自动配置。
- 待办：发布 npm 包 `contextcards`；仓库公开后加「Deploy to Cloudflare」按钮；OpenCode、WorkBuddy 的会话采集；用真实模型系统地评估整理准确率并调整提示词（`worker/src/prompts.ts`）。

## 许可

MIT
