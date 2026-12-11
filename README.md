<p align="center">
  <img src="docs/logo.svg" width="72" alt="ContextCards">
</p>

<h1 align="center">ContextCards</h1>

<p align="center">
  换个 AI 工具，不用再从头交代一遍<br>
  <sub>A personal "current state" wiki for your AI tools, running on your own Cloudflare</sub>
</p>

<p align="center">
  <img alt="Cloudflare" src="https://img.shields.io/badge/Cloudflare-免费版就够-F38020?style=flat-square">
  <img alt="MCP" src="https://img.shields.io/badge/MCP-Codex%20%7C%20Claude%20%7C%20Gemini%20%7C%20ChatGPT-5B6F9A?style=flat-square">
  <img alt="Version" src="https://img.shields.io/badge/version-0.3.0-8A7F72?style=flat-square">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-5B6F9A?style=flat-square">
</p>

<p align="center">
  <a href="#部署">部署</a> · <a href="#连接">连接</a> · <a href="#使用">使用</a> · <a href="#卸载">卸载</a> · <a href="#english">English</a>
</p>

<p align="center">
  <img src="docs/pending.png" alt="待确认的修改" width="100%">
</p>

## 这是什么

你在 Claude Code 里刚把路由器配好，转头去 Codex 问个问题，它啥都不知道，又得从头讲一遍。换台电脑、换到手机上的 ChatGPT，也一样。

ContextCards 就是给这些 AI 共用的一个小档案库：你的设备、服务器、项目、习惯，各记一张「卡片」。哪个 AI 都能查，改完东西也会顺手更新卡片。档案放在你自己的 Cloudflare 账号里，免费版就够用。

| | 没有它 | 用了它 |
| --- | --- | --- |
| 换 AI 工具 | 重新讲一遍背景 | AI 自己去查卡片 |
| 记的是什么 | 一长串聊天记录 | 只记现在的样子，旧的直接替换 |
| 改错了 | 很难找回 | 每次修改都留版本，能回滚 |
| API Key | 每台电脑都要配 | 只在云端填一次 |
| 数据放哪 | 别人的服务器 | 你自己的 Cloudflare |

## 功能

- **一份档案，到处能用**：Codex、Claude Code、Gemini CLI、Antigravity、OpenCode、Cursor，加上手机和网页上的 ChatGPT、Claude
- **只记现状**：新配置直接替换旧配置，不堆聊天记录。每一版都存着，能对比、能回滚
- **两条路更新**：AI 改完东西当场提交一句说明；后台再从会话记录里查漏，漏掉的变更先放进「待确认」，你点了才生效
- **整理在云端做**：用你自己选的模型（任何 OpenAI 兼容接口都行，便宜的就够），API Key 只在网页面板里填一次
- **本地只做采集和脱敏**：电脑上的 `ctx` 不调模型，上传前先把密码、Key 之类的抹掉，云端存之前再抹一次
- **一行命令连电脑**：面板生成命令，复制到终端就装好，之后自己更新
- **不需要域名**：Cloudflare 免费给一个 `workers.dev` 地址，有自己的域名也能绑

## 截图

<table>
  <tr>
    <td width="50%"><img src="docs/cards.png" alt="档案列表"><p align="center"><sub>档案列表</sub></p></td>
    <td width="50%"><img src="docs/card-dark.png" alt="深色模式"><p align="center"><sub>深色模式</sub></p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/devices.png" alt="设备与连接"><p align="center"><sub>设备与连接</sub></p></td>
    <td width="50%" align="center"><img src="docs/mobile.png" alt="手机" width="55%"><p align="center"><sub>手机</sub></p></td>
  </tr>
</table>

截图里是演示数据。

## 部署

先准备好：

- **Cloudflare 账号**，免费版就行。记得开两步验证，账号丢了档案也就丢了
- **GitHub 账号**，一键部署会在你的 GitHub 里放一份代码副本
- **一个模型的 API Key**，用便宜的就够，比如 `deepseek-chat`、`gemini-2.5-flash`、`gpt-5-mini`

### 方法一：一键部署（推荐）

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/itsmaige/contextcards)

1. 点上面的按钮，登录 Cloudflare
2. 设置页里：
   - 「Git 帐户」点「新建 GitHub 连接」，允许 Cloudflare 在你的 GitHub 里建代码副本（只用授权一次）
   - 数据库（DB）和授权存储（OAUTH_KV）保持「新建」
   - `ADMIN_PASSCODE` 填一个**至少 12 位**的管理口令，记到密码管理器里
3. 点「创建并部署」，等一两分钟，会给你一个网址，长这样：`https://contextcards.你的名字.workers.dev`
4. 打开网址，用管理口令登录，到「设置」里填模型接口和 API Key，点「测试模型连接」

### 方法二：命令行

需要 Node.js 22.13 或更新版本。下载代码后，在项目目录里：

```sh
npm install
npm run setup
```

它会打开浏览器让你登录 Cloudflare，然后自动建数据库、部署、设管理口令。部署完同样去面板「设置」里填模型。

<details>
<summary><b>没有域名 / 在国内访问</b></summary>

<br>

没有域名也能用，直接用 Cloudflare 给的 `workers.dev` 地址。不过在国内，这个地址经常连不上：

| | 影响 |
| --- | --- |
| 手机、网页上的 ChatGPT / Claude | 没影响，是它们的海外服务器在连 |
| 电脑上的 AI 工具和 `ctx` | 要开代理的 TUN / 全局模式，或者连接时加 `--proxy` |
| 浏览器打开面板 | 要开代理 |

不想折腾代理，就买个便宜域名（Cloudflare 上就能买），绑上去。
</details>

<details>
<summary><b>绑定自己的域名</b></summary>

<br>

1. 域名要在部署 ContextCards 的同一个 Cloudflare 账号里
2. Cloudflare 后台 →「Workers 和 Pages」→ 点开 `contextcards` → 顶部「域」→「添加域名」
3. 填个子域名，比如 `ctx.example.com`，保存。几分钟后生效，证书自动配好
4. 已经连上的电脑运行一次 `ctx set-url https://ctx.example.com`；手机上的连接器用新地址重新加一下

命令行部署的话，也可以直接 `npm run setup -- --domain ctx.example.com`。
</details>

## 连接

### 电脑

1. 面板 →「设备与连接」→ 填个设备名 →「生成连接命令」
2. 复制命令，在那台电脑的终端里运行：

   ```sh
   curl -fsSL https://你的地址/install | sh -s -- --token cc_xxxxxxxx
   ```

3. 它会问你几个问题（给哪些 AI 工具配上、要不要采集会话），按回车一路下去就行。装完重启一下正开着的 AI 工具

支持 macOS 和 Linux，Windows 请在 WSL 里跑。电脑上要先装 [Node.js](https://nodejs.org) 22.13 或更新版本。

<details>
<summary><b>这条命令具体干了啥</b></summary>

<br>

- 从你自己的服务器下载 `ctx`，装到 `~/.contextcards`
- 给找到的 AI 工具写上 MCP 配置，并在它们的全局说明文件（`AGENTS.md`、`CLAUDE.md`、`GEMINI.md` 等）末尾加一小段，告诉 AI 什么时候查档案、什么时候提交。改动都包在标记里，`ctx disconnect` 能原样删掉
- 开了会话采集的话，只采集**从现在起**的新会话，以前的不上传（想补传最近几天的，加 `--backfill-days 7`）
- 装一个后台服务（macOS 用 launchd，Linux 用 systemd），每 6 小时还会顺便检查 `ctx` 有没有新版本
</details>

<details>
<summary><b>要走代理</b></summary>

<br>

下载用 `curl -x`，命令末尾再加 `--proxy`（端口按你的代理软件填）：

```sh
curl -x http://127.0.0.1:7890 -fsSL https://你的地址/install | sh -s -- --token cc_xxxxxxxx --proxy http://127.0.0.1:7890
```

代理设置会存下来，后台服务也会用。
</details>

### 手机、网页上的 ChatGPT / Claude

在「连接器（Connectors）」里加一个自定义连接器，地址填 `https://你的地址/mcp`。会跳到授权页，输入管理口令，点「允许」。

不支持连接器的 AI：面板里打开卡片，点「复制给 AI」，粘到对话框里。

## 使用

平时基本不用管。AI 需要的时候会自己查，改完东西会自己提交。你偶尔去面板看看「待确认」就行。

| 想干嘛 | 在哪 |
| --- | --- |
| 确认 AI 整理出来的修改 | 面板「待确认」：确认、改一下再确认，或者不要 |
| 看、改、删卡片，回滚旧版本 | 面板「档案」→ 点开卡片 →「历史版本」 |
| 导入已有的笔记（`.md` / `.txt`） | 面板「档案」→「导入资料」，整理结果先进待确认 |
| 处理失败了重试 | 面板「最近变更」 |
| 某台电脑丢了 | 面板「设备与连接」→「作废令牌」 |
| 换模型、关掉自动生效 | 面板「设置」 |
| 某个目录不想被采集 | `ctx ignore <目录>` |

<details>
<summary><b>ctx 命令一览</b></summary>

<br>

```
ctx status                          连接和采集状态
ctx collect --dry-run               看看会上传什么（不真传）
ctx note "说明" [--slug infra/xxx]   手动提交一条变更
ctx list [关键词] / ctx show <编号>   查看档案
ctx ignore <目录>                    这个目录下的会话不再采集
ctx adapters enable hermes          开启 Hermes 会话采集（默认关）
ctx set-url <新地址>                 服务器换地址后切过去
ctx update                          立刻更新 ctx
ctx disconnect                      删掉这台电脑上的全部配置和数据
```

找不到 `ctx` 的话，用 `~/.contextcards/bin/ctx`。
</details>

<details>
<summary><b>数据和安全</b></summary>

<br>

- 卡片、历史版本、待确认都存在你自己账号的 D1 数据库里
- API Key 加密后存，密钥从管理口令算出来。**改了管理口令，要回「设置」重新填一次 API Key**
- 管理口令输错 10 次锁 10 分钟
- 设备令牌数据库里只存哈希，明文只在生成时显示一次
- 脱敏能认出常见的 Key、Token、私钥、URL 里的密码、`password=`、「密码：xxx」这类写法，但认不全所有写法。**别指望它保护明文密码**，密码最好放密码管理器，聊天里只说条目名
- 脱敏后的会话片段和卡片内容会发给你在「设置」里填的模型服务商
</details>

## 更新

- **一键部署的**：在你 GitHub 里那份副本仓库里运行 `git pull https://github.com/itsmaige/contextcards main && git push`，Cloudflare 会自动重新部署
- **命令行部署的**：`git pull && npm install && npm run deploy`
- **电脑上的 `ctx`**：服务器更新后它会自己跟上，急的话运行 `ctx update`

## 卸载

- **电脑**：运行 `ctx disconnect`，配置、后台服务、本地数据都会删掉
- **云端**：Cloudflare 后台删掉 Worker `contextcards`、D1 数据库 `contextcards`，以及名字以 `contextcards` 开头的 KV

<details>
<summary><b>用命令删云端</b></summary>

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
| 会话采集 | Codex、Claude Code、Antigravity 默认开；Hermes 默认关 |
| 连接器 | ChatGPT、Claude（手机和网页） |
| 电脑系统 | macOS、Linux；Windows 用 WSL |
| 需要 | Node.js 22.13+（只有电脑上的 `ctx` 要） |
| 免费额度 | 个人用远到不了 Cloudflare 免费版上限；模型费用看你选的服务，便宜模型一个月几块钱 |

## 目录结构

```
src/          Cloudflare Worker：API、MCP、OAuth、整理队列、面板
migrations/   D1 建表脚本
cli/          电脑上的 ctx（纯 Node.js，没有依赖，打包进 Worker，由 /install 分发）
scripts/      部署、打包、端到端测试
test/         单元测试
docs/         README 用的图
```

<details>
<summary><b>开发</b></summary>

<br>

```sh
npm install
npm run test:all    # 单元测试 + 类型检查 + 端到端测试（用模拟模型）
npm run dev         # 本地跑 Worker，需要在 .dev.vars 里写 ADMIN_PASSCODE=...
```

整理档案用的提示词在 `src/prompts.ts`。
</details>

## English

**ContextCards** is a small wiki of "current state" cards (your machines, servers, projects and preferences) shared by all your AI tools over MCP. It runs on your own Cloudflare account, and the free plan is enough.

- One set of cards for Codex, Claude Code, Gemini CLI, Antigravity, OpenCode, Cursor, and ChatGPT / Claude on phone or web
- Cards keep only the current state; every change is versioned and can be rolled back
- AIs submit a short note after changing something; a background collector also scans session logs and queues missed changes for your review
- Merging is done in the cloud by any OpenAI-compatible model you choose. The API key is entered once in the dashboard
- The local `ctx` tool only collects and redacts. It never calls a model

**Deploy**: click the *Deploy to Cloudflare* button above, set `ADMIN_PASSCODE` (12+ characters), then open the dashboard and add your model under *Settings*. Or run `npm install && npm run setup`.

**Connect a computer** (macOS / Linux / WSL, Node.js 22.13+): in the dashboard, go to *Devices* and click *Generate command*, then run it:

```sh
curl -fsSL https://your-worker/install | sh -s -- --token cc_xxxxxxxx
```

**Phone / web**: add a custom connector with `https://your-worker/mcp` and approve it with your passcode.

**Uninstall**: `ctx disconnect` on each computer, then delete the `contextcards` Worker, D1 database and KV namespace.

## License

[MIT](LICENSE) © itsmaige
