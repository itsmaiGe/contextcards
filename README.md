<p align="center">
  <img src="docs/logo.svg" width="72" alt="ContextCards">
</p>

<h1 align="center">ContextCards</h1>

<p align="center">
  让不同的 AI 工具共用同一份背景资料<br>
  <sub>A personal "current state" wiki for your AI tools, running on your own Cloudflare</sub>
</p>

<p align="center">
  <img alt="Cloudflare" src="https://img.shields.io/badge/Cloudflare-免费版就够-F38020?style=flat-square">
  <img alt="MCP" src="https://img.shields.io/badge/MCP-Codex%20%7C%20Claude%20%7C%20Gemini%20%7C%20ChatGPT-5B6F9A?style=flat-square">
  <img alt="Version" src="https://img.shields.io/badge/version-0.5.0-8A7F72?style=flat-square">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-5B6F9A?style=flat-square">
</p>

<p align="center">
  <a href="#快速开始">快速开始</a> · <a href="#部署">部署</a> · <a href="#连接">连接</a> · <a href="#使用">使用</a> · <a href="#卸载">卸载</a> · <a href="#english">English</a>
</p>

<p align="center">
  <img src="docs/home.png" alt="档案" width="100%">
</p>

## 简介

在 Claude Code 里配好的环境，换到 Codex 或手机上的 ChatGPT 后，对方并不知情，通常需要重新说明一遍。

ContextCards 把你的设备、服务器、项目和使用习惯整理成一张张「卡片」，供各个 AI 工具查阅；AI 改完配置后也会提交更新。卡片存放在你自己的 Cloudflare 账号里，免费版即可。

| | 不使用 | 使用 ContextCards |
| --- | --- | --- |
| 换 AI 工具 | 重新说明背景 | AI 自行查阅卡片 |
| 记录内容 | 大量聊天记录 | 只记当前状态，旧内容直接替换 |
| 改错了 | 难以找回 | 每次修改都保留版本，可回滚 |
| API Key | 每台电脑分别配置 | 只在云端填写一次 |
| 数据位置 | 第三方服务器 | 你自己的 Cloudflare |

## 快速开始

一共 5 步，大约 10 分钟。第 1 步在 Cloudflare 完成；登录面板后，顶部会显示「开始使用」清单，带你做完剩下几步，每完成一步自动打勾。

| 步骤 | 在哪里 | 做什么 |
| --- | --- | --- |
| ① 部署 | Cloudflare | 点[「部署」](#部署)一节的按钮，设一个管理口令，得到一个网址，这就是你的档案库 |
| ② 登录面板 | 浏览器 | 打开这个网址，输入管理口令 |
| ③ 填写模型 | 面板「设置」 | 填写接口地址和 API Key，点「测试模型连接」 |
| ④ 连接电脑 | 面板 + 终端 | 在面板生成一行命令，到电脑终端里运行，然后重启 AI 工具 |
| ⑤ 连接手机（可选） | ChatGPT / Claude App | 添加自定义连接器，地址填 `你的网址/mcp` |

做完之后不需要再手动操作：AI 会自行查阅和提交，你偶尔到面板确认整理出的修改即可。

<p align="center"><img src="docs/setup.png" alt="开始使用清单" width="88%"><br><sub>面板里的「开始使用」清单：当前步骤展开，完成后自动打勾</sub></p>

## 功能

- **多个工具共用**：Codex、Claude Code、Gemini CLI、Antigravity、OpenCode、Cursor，加上手机和网页上的 ChatGPT、Claude
- **只记现状**：新配置替换旧配置，不保存聊天记录。每个版本都会保留，可以对比和回滚
- **两种更新方式**：AI 完成修改后提交一段说明；后台同时从会话记录中查找遗漏的变更，放入「待确认」，确认后才生效
- **云端整理**：使用你选择的模型（支持任意 OpenAI 兼容接口，低价模型即可），API Key 只需在网页面板中填写一次
- **本地只做采集和脱敏**：电脑上的 `ctx` 不调用模型，上传前去除密码、Key 等内容，云端保存前再处理一次
- **一行命令连接电脑**：在面板生成命令，复制到终端运行即可安装
- **网页面板**：浅色、深色两套主题；手机上使用底部标签栏
- **不需要域名**：可以直接使用 Cloudflare 提供的 `workers.dev` 地址，也可以绑定自己的域名

## 截图

<table>
  <tr>
    <td width="50%"><img src="docs/pending.png" alt="待确认"><p align="center"><sub>待确认</sub></p></td>
    <td width="50%"><img src="docs/card-dark.png" alt="深色模式"><p align="center"><sub>深色模式</sub></p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/devices.png" alt="设备与连接"><p align="center"><sub>设备与连接</sub></p></td>
    <td width="50%"><img src="docs/settings.png" alt="设置"><p align="center"><sub>设置</sub></p></td>
  </tr>
</table>

<p align="center"><img src="docs/mobile.png" alt="手机" width="100%"><br><sub>手机</sub></p>

截图中为演示数据。

## 部署

需要准备：

- **Cloudflare 账号**：免费版即可。建议开启两步验证，账号被盗意味着档案泄露
- **GitHub 账号**：一键部署会在你的 GitHub 中创建一份代码副本
- **模型 API Key**：低价模型即可，例如 `deepseek-chat`、`gemini-2.5-flash`、`gpt-5-mini`

### 方法一：一键部署（推荐）

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/itsmaige/contextcards)

1. 点击上方按钮，登录 Cloudflare
2. 在设置页中：
   - 「Git 帐户」点「新建 GitHub 连接」，授权 Cloudflare 在你的 GitHub 中创建代码副本（只需一次）
   - 数据库（DB）和授权存储（OAUTH_KV）保持「新建」
   - `ADMIN_PASSCODE` 填写**至少 12 位**的管理口令，并保存到密码管理器
3. 点击「创建并部署」，一两分钟后会得到一个网址，例如`https://contextcards.你的名字.workers.dev`
4. 打开网址，用管理口令登录。面板顶部的「开始使用」清单会带你完成后面的步骤：在「设置」中填写模型接口和 API Key，点击「测试模型连接」，然后连接电脑

### 方法二：命令行

需要 Node.js 22.13 或更新版本。下载代码后，在项目目录中运行：

```sh
npm install
npm run setup
```

命令会打开浏览器登录 Cloudflare，然后自动创建数据库、部署并设置管理口令。完成后同样在面板「设置」中填写模型。

<details>
<summary><b>没有域名 / 在国内访问</b></summary>

<br>

没有域名也可以使用 Cloudflare 提供的 `workers.dev` 地址，但在中国大陆经常无法直连：

| | 影响 |
| --- | --- |
| 手机、网页上的 ChatGPT / Claude | 不受影响（由它们的海外服务器连接） |
| 电脑上的 AI 工具和 `ctx` | 需要开启代理的 TUN / 全局模式，或连接时加 `--proxy` |
| 浏览器打开面板 | 需要开启代理 |

如果不想依赖代理，可以购买一个域名（Cloudflare 上即可购买）并绑定。
</details>

<details>
<summary><b>绑定自己的域名</b></summary>

<br>

1. 域名需要托管在部署 ContextCards 的同一个 Cloudflare 账号中
2. Cloudflare 后台 →「Workers 和 Pages」→ 点开 `contextcards` → 顶部「域」→「添加域名」
3. 填写子域名，例如 `ctx.example.com`，保存。几分钟后生效，证书自动配置
4. 已连接的电脑运行一次 `ctx set-url https://ctx.example.com`；手机上的连接器需要用新地址重新添加

命令行部署时也可以直接运行 `npm run setup -- --domain ctx.example.com`。
</details>

## 连接

### 电脑

1. 面板 →「设备与连接」→ 填写设备名称 →「生成连接命令」
2. 在那台电脑的终端中运行生成的命令：

   ```sh
   curl -fsSL https://你的地址/install | sh -s -- --token cc_xxxxxxxx
   ```

3. 按提示选择要配置的 AI 工具、是否采集会话。完成后重启已打开的 AI 工具

支持 macOS 和 Linux，Windows 请在 WSL 中运行。需要先安装 [Node.js](https://nodejs.org) 22.13 或更新版本。

**会不会常驻后台？** 只有开启会话采集时才会。安装时会询问：

| 选择 | 电脑上会有什么 |
| --- | --- |
| 开启采集 | 一个开机自启的后台程序：每分钟检查一次新的 AI 对话，去掉密码等内容后上传；每 6 小时检查一次 `ctx` 更新。它不调用模型，平时几乎不占资源 |
| 不开启 | 没有常驻程序，只修改 AI 工具的配置。AI 照样能读写档案，需要更新时手动运行 `ctx update` |

AI 工具读写档案是直接连云端的，不经过这个后台程序。用 `ctx status` 查看状态，`ctx disconnect` 全部移除。

<details>
<summary><b>这条命令做了什么</b></summary>

<br>

- 从你自己的服务器下载 `ctx`，安装到 `~/.contextcards`
- 为检测到的 AI 工具写入 MCP 配置，并在它们的全局说明文件（`AGENTS.md`、`CLAUDE.md`、`GEMINI.md` 等）末尾加一段说明，告诉 AI 何时查阅、何时提交。改动都包在标记内，`ctx disconnect` 可以原样移除
- 开启会话采集后，只采集**此后**的新会话，已有会话不上传（需要补传最近几天的，加 `--backfill-days 7`）
- 开启会话采集时，安装后台服务（macOS 用 launchd，Linux 用 systemd），并每 6 小时检查一次 `ctx` 新版本
</details>

<details>
<summary><b>使用代理</b></summary>

<br>

下载时用 `curl -x`，并在命令末尾加 `--proxy`（端口按你的代理软件填写）：

```sh
curl -x http://127.0.0.1:7890 -fsSL https://你的地址/install | sh -s -- --token cc_xxxxxxxx --proxy http://127.0.0.1:7890
```

代理设置会被保存，后台服务也会使用。
</details>

### 手机、网页上的 ChatGPT / Claude

在「连接器（Connectors）」中添加自定义连接器，地址填 `https://你的地址/mcp`。跳转到授权页后，输入管理口令并点击「允许」。

不支持连接器的 AI：在面板中打开卡片，点击「复制给 AI」，粘贴到对话框。

## 使用

日常无需手动操作：AI 需要时会自行查阅，修改后会自行提交。定期在面板查看「待确认」即可。

| 操作 | 位置 |
| --- | --- |
| 确认整理出的修改 | 面板「待确认」 |
| 查看、编辑、删除卡片，回滚旧版本 | 面板「档案」→ 点开卡片 →「历史版本」 |
| 导入已有笔记（`.md` / `.txt`） | 面板「档案」→「导入资料」 |
| 重试处理失败的条目 | 面板「最近变更」 |
| 停用某台电脑 | 面板「设备与连接」→「作废令牌」 |
| 更换模型、关闭自动生效 | 面板「设置」 |
| 排除某个目录 | `ctx ignore <目录>` |

<details>
<summary><b>ctx 命令一览</b></summary>

<br>

```
ctx status                          连接和采集状态
ctx collect --dry-run               显示将要上传的内容（不上传）
ctx note "说明" [--slug infra/xxx]   手动提交一条变更
ctx list [关键词] / ctx show <编号>   查看档案
ctx ignore <目录>                    这个目录下的会话不再采集
ctx adapters enable hermes          开启 Hermes 会话采集（默认关）
ctx set-url <新地址>                 服务器更换地址后切换
ctx update                          立即更新 ctx
ctx disconnect                      移除这台电脑上的全部配置和数据
```

找不到 `ctx` 命令时，使用 `~/.contextcards/bin/ctx`。
</details>

<details>
<summary><b>数据与安全</b></summary>

<br>

- 卡片、历史版本和待确认内容存放在你自己账号的 D1 数据库中
- API Key 加密保存，密钥由管理口令派生。**修改管理口令后，需要在「设置」中重新填写 API Key**
- 管理口令输错 10 次后锁定 10 分钟
- 设备令牌在数据库中只存哈希，明文只在生成时显示一次
- 脱敏可识别常见的 Key、Token、私钥、URL 中的密码、`password=`、「密码：xxx」等写法，但无法覆盖所有情况。**请不要依赖它保护明文密码**，密码建议存放在密码管理器中，对话里只提条目名
- 脱敏后的会话片段和卡片内容会发送给你在「设置」中填写的模型服务商
</details>

## 更新

- **一键部署**：在你 GitHub 中的副本仓库里运行 `git pull https://github.com/itsmaige/contextcards main && git push`，Cloudflare 会自动重新部署
- **命令行部署**：`git pull && npm install && npm run deploy`
- **电脑上的 `ctx`**：服务器更新后自动跟进，也可以手动运行 `ctx update`

## 卸载

- **电脑**：运行 `ctx disconnect`，会移除配置、后台服务和本地数据
- **云端**：在 Cloudflare 后台删除 Worker `contextcards`、D1 数据库 `contextcards`，以及名字以 `contextcards` 开头的 KV

<details>
<summary><b>用命令删除云端资源</b></summary>

<br>

```sh
npx wrangler delete --name contextcards
npx wrangler d1 delete contextcards
npx wrangler kv namespace list    # 找到 KV 的 ID
npx wrangler kv namespace delete --namespace-id <KV 的 ID>
```
</details>

## 兼容性

| | |
| --- | --- |
| 自动配置 | Codex、Claude Code、Gemini CLI、Antigravity、OpenCode、Cursor |
| 会话采集 | Codex、Claude Code、Antigravity 默认开启；Hermes 默认关闭 |
| 连接器 | ChatGPT、Claude（手机和网页） |
| 电脑系统 | macOS、Linux；Windows 需使用 WSL |
| 运行环境 | Node.js 22.13+（仅电脑上的 `ctx` 需要） |
| 费用 | 个人使用远低于 Cloudflare 免费版上限；模型费用取决于所选服务，低价模型每月通常几元 |

## 目录结构

```
src/          Cloudflare Worker：API、MCP、OAuth、整理队列、面板
migrations/   D1 建表脚本
cli/          电脑上的 ctx（纯 Node.js，无依赖，打包进 Worker，由 /install 分发）
scripts/      部署、打包、端到端测试
test/         单元测试
docs/         README 图片
```

<details>
<summary><b>开发</b></summary>

<br>

```sh
npm install
npm run test:all    # 单元测试 + 类型检查 + 端到端测试（用模拟模型）
npm run dev         # 本地运行 Worker，需要在 .dev.vars 中写 ADMIN_PASSCODE=...
```

整理档案的提示词在 `src/prompts.ts`。
</details>

## English

**ContextCards** is a small wiki of "current state" cards (your machines, servers, projects and preferences) shared by all your AI tools over MCP. It runs on your own Cloudflare account, and the free plan is enough.

- One set of cards for Codex, Claude Code, Gemini CLI, Antigravity, OpenCode, Cursor, and ChatGPT / Claude on phone or web
- Cards keep only the current state; every change is versioned and can be rolled back
- AIs submit a short note after changing something; a background collector also scans session logs and queues missed changes for your review
- Merging is done in the cloud by any OpenAI-compatible model you choose. The API key is entered once in the dashboard
- The local `ctx` tool only collects and redacts. It never calls a model

**Deploy**: click the *Deploy to Cloudflare* button above, set `ADMIN_PASSCODE` (12+ characters), then open the dashboard. A *Getting started* checklist at the top walks you through the rest (model, first computer, phone) and ticks each step off once it actually works. Or run `npm install && npm run setup`.

**Connect a computer** (macOS / Linux / WSL, Node.js 22.13+): in the dashboard, go to *Devices* and click *Generate command*, then run it. A background service is installed only if you enable session collection:

```sh
curl -fsSL https://your-worker/install | sh -s -- --token cc_xxxxxxxx
```

**Phone / web**: add a custom connector with `https://your-worker/mcp` and approve it with your passcode.

**Uninstall**: `ctx disconnect` on each computer, then delete the `contextcards` Worker, D1 database and KV namespace.

## License

[MIT](LICENSE) © itsmaige
