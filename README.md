<p align="center">
  <img src="docs/logo.svg" width="72" alt="ContextCards">
</p>

<h1 align="center">ContextCards</h1>

<p align="center">
  让不同的 AI 工具共用同一份背景资料<br>
  <sub>A shared "current state" wiki for your AI tools, kept in your own private GitHub repo</sub>
</p>

<p align="center">
  <img alt="GitHub" src="https://img.shields.io/badge/GitHub-免费账号就够-24292F?style=flat-square">
  <img alt="MCP" src="https://img.shields.io/badge/MCP-Codex%20%7C%20Claude%20%7C%20Gemini%20%7C%20Cursor-5B6F9A?style=flat-square">
  <img alt="Version" src="https://img.shields.io/badge/version-1.0.2-8A7F72?style=flat-square">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-5B6F9A?style=flat-square">
</p>

<p align="center">
  <a href="#快速开始">快速开始</a> · <a href="#日常使用">日常使用</a> · <a href="#常见问题">常见问题</a> · <a href="#更新与卸载">更新与卸载</a> · <a href="#english">English</a>
</p>

<p align="center">
  <img src="docs/home.png" alt="档案库首页" width="88%"><br>
  <sub>档案库首页：档案目录、待确认的修改和最近一次整理</sub>
</p>

## 这是什么

在 Claude Code 里刚配好的服务器，换到 Codex 问，它并不知道，又得从头讲一遍。

ContextCards 把你的设备、服务器、项目和使用习惯整理成一份份「档案」，放在你自己的 GitHub 私有仓库里。AI 工具干活前先查档案，改完配置把结果交回来，档案随之更新。

| | 不用 | 用了之后 |
| --- | --- | --- |
| 换个 AI 工具 | 重新交代背景 | 它自己查档案 |
| 记下来的东西 | 一堆聊天记录 | 只留当前状态，旧内容直接替换 |
| 改错了 | 很难找回 | 每次修改都是一次 Git 提交，可以回退 |
| API Key | 每台电脑各配一遍 | 只存在仓库的 Secrets 里，换电脑不用再填 |
| 数据放在哪 | 第三方服务器 | 你自己的私有仓库 |

## 它怎么运转

```mermaid
flowchart LR
  A["电脑上的 AI 工具<br>Codex / Claude Code / …"] -- "查档案、交说明<br>（本地 ctx）" --> R[("你的私有仓库<br>cards/ 档案")]
  R -- "GitHub Actions<br>用你的模型整理" --> R
  R -- "需要你核对的修改" --> PR["Pull Request"]
  PR -- "合并" --> R
  P["手机上的 ChatGPT / Claude"] -. "只读" .-> R
```

- **电脑上的 `ctx`**：AI 工具通过它读写档案。上传前会遮盖常见的密码和 Key。日常不调用模型，只在设置或更换模型时测试一次。
- **GitHub Actions**：在你的仓库里运行，用你填的模型把交上来的说明整理进对应档案。
- **直接生效还是先核对**：普通的小修改直接生效，包括按你说的新值更新版本号、端口、地址。大幅改写、删除整份档案、删改注意事项，或原有信息被改掉却没给出新值时，会开一个 Pull Request，你点合并才生效。

<table>
  <tr>
    <td width="50%"><img src="docs/card.png" alt="一份档案"><p align="center"><sub>一份档案：普通的 Markdown 文件</sub></p></td>
    <td width="50%"><img src="docs/pr.png" alt="待确认的修改"><p align="center"><sub>待确认的修改：写明原因，核对后合并或关闭</sub></p></td>
  </tr>
</table>

截图中为演示数据。

## 快速开始

一共 4 步，十分钟左右。先准备好：

- GitHub 账号（免费的就行）
- 一个模型 API Key，任何 OpenAI 兼容接口都可以，比如 DeepSeek、OpenRouter、硅基流动。整理档案用便宜的模型就够
- 电脑上装好 [Node.js](https://nodejs.org) 22.13 或更新版本（macOS 可以用 `brew install node`）。支持 macOS、Linux，Windows 需要 WSL

### ① 建一个档案库

点这个链接，用模板建一个**私有**仓库。名字随意，可见性选 **Private**，默认分支保持 `main`：

**[→ 创建我的档案库](https://github.com/new?template_owner=itsmaige&template_name=contextcards-template&name=my-contextcards&visibility=private)**

不要拿已有的项目仓库当档案库。建好后，仓库首页有一份「开始使用」清单，后面每做完一步会自动打勾。

### ② 连接电脑

在终端运行：

```sh
curl -fsSL https://raw.githubusercontent.com/itsmaige/contextcards/main/install.sh | sh
```

跟着提示走：

1. **登录 GitHub**：终端显示一个验证码，在浏览器打开 `github.com/login/device` 输入，点 Authorize
2. **安装 ContextCards**：第一次用会让你安装 GitHub App。安装页面选 *Only select repositories*，只勾刚才建的档案库
3. **填模型**：接口地址、模型名、API Key。填完先在本机测一次，再在 GitHub 上实际跑一次
4. **配置 AI 工具**：自动找到电脑上的 Codex、Claude Code 等，把 ContextCards 加进去

<p align="center"><img src="docs/setup.png" alt="安装过程" width="88%"><br><sub>安装过程</sub></p>

完成后重启已经打开的 AI 工具。换一台电脑，再运行一次这行命令，选同一个档案库，模型不用重新填。

### ③ 验证读写

运行 `ctx verify`，它会给出一个虚构的项目代号。把代号交给 AI 记下来，等 GitHub 整理完，换一个工具或开一个新会话问它这个代号。答对了，再运行一次 `ctx verify`，首页清单的最后一项就会打勾。

### ④ 手机（可选）

在 ChatGPT 或 Claude 的设置里打开 GitHub 连接，授权时选这个档案库。之后在对话里让它「看看我的档案」就行。手机上只能读，不能改。

## 日常使用

基本不用管。AI 需要时自己会查，改完会自己交。你偶尔做两件事：

- **看一眼档案库首页**：档案目录、最近一次整理、有没有积压
- **处理 Pull Request**：点 **Files changed** 看改动，没问题就合并，不对就关掉

想手动改档案，直接在 GitHub 网页上编辑 `cards/` 里的文件，改错了在提交历史里能找回来。

<details>
<summary><b>ctx 常用命令</b></summary>

<br>

```
ctx status                         设置进度、待确认的修改、整理状态
ctx verify                         验证 AI 能否提交并读回档案
ctx list [关键词]                    搜索档案
ctx show infra/home-router         查看一份档案
ctx note "说明"                     手动提交一条变更
ctx sync                           补交离线时存下的说明，并重新触发整理
ctx model                          更换模型或 API Key
ctx tools                          新装了 AI 工具后重新配置
ctx collect on|off                 开启 / 关闭本地会话预览
ctx collect                        逐条查看本地会话，手写摘要补录
ctx ignore <目录>                   这个目录下的会话不预览
ctx proxy http://127.0.0.1:7890    通过代理访问 GitHub
ctx update                         更新到最新版本
ctx disconnect                     断开这台电脑，清掉配置和本地数据
```

找不到 `ctx` 命令时，用 `~/.contextcards/bin/ctx`。
</details>

<details>
<summary><b>档案库里都有什么</b></summary>

<br>

```
cards/<分类>/<名字>.md    档案，一份一个文件（分类：infra 设备与服务器、projects 项目、prefs 偏好与习惯）
inbox/                   刚交上来、还没整理的说明（整理完自动清空）
inbox/failed/            连续 5 次整理失败的说明
contextcards.json        模型、语言、时区、单份档案的字数上限
.contextcards/           索引、运行状态、已连接的电脑
.github/workflows/       整理用的 GitHub Actions
```

API Key 存在仓库 Settings → Secrets 的 `CONTEXTCARDS_API_KEY` 里，和接口地址、模型名绑定。
</details>

## 常见问题

<details>
<summary><b>一定要自己的 API Key 吗？</b></summary>

<br>

是的。整理档案要调用模型，用的是你自己的 Key，费用走你的账户。便宜的模型每月一般几块钱。Key 只存在仓库 Secrets 里，电脑上不保存。

Key 和接口地址、模型名绑定在一起。有人改了仓库里的接口地址而没有重新授权时，整理会停下来，不会把 Key 发到新地址。更换模型请用 `ctx model`。
</details>

<details>
<summary><b>哪些修改直接生效，哪些要我核对？</b></summary>

<br>

直接生效：

- 追加新信息、换一种说法
- 按你提交的说明更新版本号、端口、地址，比如「升级到 2.15.0」「端口改成 3002」
- 「最后更新」之类的日期变化

开 Pull Request 等你核对：

- 原有的地址、命令或数字被改掉，但你的说明里没有对应的新值（多半是模型自己编的）
- 一次改动超过 3 处地址、命令或数字
- 删改了含「禁止」「必须」「不要」的注意事项
- 正文缩短超过四分之一，或大半被改写
- 删除整份档案、一条说明涉及多份档案
- 手动补录的会话摘要

Pull Request 里会写明原因。
</details>

<details>
<summary><b>会话预览是什么？要不要开？</b></summary>

<br>

默认不开，不开也完全能用。

开启后，电脑上会常驻一个后台服务（登录后自启），统计本机有多少段新的 AI 对话可以补录。对话原文只留在本机，不会自动上传。想补录时运行 `ctx collect`，逐条查看，手写一段简短说明并确认后才提交，提交后还要你在 GitHub 上合并。

开关用 `ctx collect on` / `ctx collect off`。
</details>

<details>
<summary><b>哪些内容会离开电脑？密码会不会被传上去？</b></summary>

<br>

写进私有仓库的有：AI 提交的说明、你确认过的补录摘要、电脑名称和连接状态。整理时，模型服务商会收到这些说明、档案目录和相关档案的正文。

上传前和整理前各遮盖一次常见的 Key、Token、私钥、`password=`、「密码：xxx」等写法，但不可能覆盖所有情况。密码建议放在密码管理器里，对话里只提条目名。

收件箱清空后，提交过的说明仍留在 Git 历史里；关闭 Pull Request 也不会撤回已经发给模型的内容。
</details>

<details>
<summary><b>整理失败怎么办？</b></summary>

<br>

- **断网**：AI 仍能读本机缓存。说明会先存在本机，联网后运行 `ctx sync` 补交。
- **模型临时出错或回复不完整**：说明留在收件箱，过一会儿自动重试；连续失败 5 次移到 `inbox/failed/`，修好原因后移回 `inbox/` 即可重新整理。
- **无法创建 Pull Request**：多半是仓库设置不允许。在仓库 Settings → Actions → General 勾选 *Allow GitHub Actions to create and approve pull requests*，再运行 `ctx sync`。在这之前，整理结果会先存着，按 1、3、9、24 小时的间隔重试，不会重复调用模型。
- **API Key 失效或模型设置对不上**：整理会停下，运行 `ctx model` 重新设置。

出错原因会显示在档案库首页和 `ctx status` 里。模型给出的内容看起来正常但事实有误时，程序不一定能发现，重要资料请核对改动。
</details>

<details>
<summary><b>为什么 GitHub App 要这么多权限？</b></summary>

<br>

App 只能访问你安装时勾选的仓库。各项权限的用途：

- **Contents**：读写档案
- **Pull requests**：开修改提议
- **Secrets**：把 API Key 存进仓库 Secrets
- **Actions**：触发并查看整理任务
- **Administration**：打开仓库里「允许 Actions 创建 Pull Request」的开关，新仓库默认是关的

程序只连接默认分支为 `main` 的私有仓库，发现仓库变成公开时会停止上传和整理。
</details>

<details>
<summary><b>要花钱吗？</b></summary>

<br>

模型费用取决于你选的服务。GitHub 这边，私有仓库的 Actions 有免费额度；整理每 3 小时定时检查一次，有新说明时也会运行，每次至少按 1 分钟计，个人使用通常在免费额度内，具体以 GitHub 当前政策为准。
</details>

<details>
<summary><b>在国内能用吗？</b></summary>

<br>

需要能连上 GitHub。连不上时打开代理软件的 TUN / 全局模式，或者安装时在命令末尾加 `-s -- --proxy http://127.0.0.1:7890`（端口按你的代理软件填），之后 `ctx` 会一直用这个代理。
</details>

<details>
<summary><b>支持哪些工具和系统？</b></summary>

<br>

| | |
| --- | --- |
| 自动配置 | Codex、Claude Code、Gemini CLI、Antigravity、OpenCode、Cursor |
| 会话预览 | 开启后包含 Codex、Claude Code、Antigravity；Hermes 需单独启用 |
| 手机 / 网页 | ChatGPT、Claude（通过它们自带的 GitHub 连接，只读） |
| 系统 | macOS、Linux；Windows 需要 WSL |
</details>

## 更新与卸载

- **更新**：运行 `ctx update`；开了会话预览的电脑会自动更新。下载的文件要和发布记录里的校验值一致才会安装。档案库里的整理程序跟随 `itsmaige/contextcards@v1` 自动更新。
- **工作流文件**：仓库里的 `.github/workflows/contextcards.yml` 不会自动替换。旧档案库可以对照[最新模板](template/.github/workflows/contextcards.yml)手动更新，这次更新的变化见 [1.0.2 说明](docs/1.0.2.md)。从 1.0.0 升级请先读 [1.0.1 说明](docs/1.0.1.md)。
- **卸载一台电脑**：先运行 `ctx sync` 补交没发出去的说明，再运行 `ctx disconnect`，会移除 AI 工具配置、后台服务和本地数据，不会删除 GitHub 上的档案。
- **彻底不用了**：每台电脑都 `ctx disconnect`，再到 GitHub 的 Settings → Applications 撤销授权、卸载 ContextCards。档案库删不删随你。

<details>
<summary><b>开发</b></summary>

<br>

```
src/action/    GitHub Action：整理收件箱、开 Pull Request、生成档案库首页
src/cli/       电脑上的 ctx：设置、MCP 服务、会话预览
src/shared/    两边共用：档案格式、提示词、模型调用、脱敏
template/      档案库模板
scripts/       打包、发布、端到端测试
```

```sh
npm ci
npm run test:all     # 构建、单元测试、端到端测试（本地 Git，模拟 GitHub 和模型）
```

整理档案的提示词在 `src/shared/prompts.mjs`，直接生效还是开 Pull Request 的规则在 `src/action/organize.mjs` 的 `reviewReason`。
</details>

## English

**ContextCards** keeps a small wiki of "current state" cards (your machines, servers, projects and preferences) in a private GitHub repo, shared by all your AI tools over MCP.

- One set of cards for Codex, Claude Code, Gemini CLI, Antigravity, OpenCode and Cursor; ChatGPT / Claude on phone or web can read it through their GitHub connector
- Cards keep only the current state; every change is a Git commit
- AI tools submit a short note after changing something. GitHub Actions merges it into the cards with your own OpenAI-compatible model. Routine edits apply directly; destructive edits, changed facts without a new value from the note, and manual summaries open a pull request for review
- The API key lives in the repo's Secrets, bound to the endpoint and model name, not on your computers
- Optional local conversation preview: logs stay on the computer; only a summary you type and confirm is submitted

**Get started**: [create your archive from the template](https://github.com/new?template_owner=itsmaige&template_name=contextcards-template&name=my-contextcards&visibility=private) (keep it private, default branch `main`), then on each computer (macOS / Linux / WSL, Node.js 22.13+) run:

```sh
curl -fsSL https://raw.githubusercontent.com/itsmaige/contextcards/main/install.sh | sh
```

It signs you in to GitHub, installs the ContextCards app on the repo, asks for your model and key, and configures the AI tools it finds. Run `ctx verify` to check that a note can be written and read back in a new session.

**Uninstall**: `ctx disconnect` on each computer, then uninstall the ContextCards app in GitHub settings.

## License

[MIT](LICENSE) © itsmaige
