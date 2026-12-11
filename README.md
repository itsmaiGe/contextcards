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
  <img alt="Version" src="https://img.shields.io/badge/version-1.0.0-8A7F72?style=flat-square">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-5B6F9A?style=flat-square">
</p>

<p align="center">
  <a href="#快速开始">快速开始</a> · <a href="#日常使用">日常使用</a> · <a href="#常见问题">常见问题</a> · <a href="#更新与卸载">更新与卸载</a> · <a href="#english">English</a>
</p>

## 这是什么

在 Claude Code 里刚配好的服务器，换到 Codex 问，它一无所知，又得从头讲一遍。

ContextCards 把你的设备、服务器、项目和使用习惯整理成一份份「档案」，放在你自己的 GitHub 私有仓库里。各个 AI 工具干活前先查档案，改完配置再把结果交回来，档案会自动更新。

| | 不用 | 用了之后 |
| --- | --- | --- |
| 换个 AI 工具 | 重新交代背景 | 它自己去查档案 |
| 记下来的东西 | 一堆聊天记录 | 只留当前状态，旧的直接替换 |
| 改错了 | 很难找回 | 每次修改都是一次 Git 提交，随时能回退 |
| API Key | 每台电脑各配一遍 | 只存在仓库的 Secrets 里，换电脑不用再填 |
| 数据放在哪 | 第三方服务器 | 你自己的私有仓库 |

## 它怎么运转

```mermaid
flowchart LR
  A["电脑上的 AI 工具<br>Codex / Claude Code / …"] -- "查档案、交更新<br>(本地 ctx)" --> R[("你的私有仓库<br>cards/ 档案")]
  R -- "GitHub Actions<br>用你的模型整理" --> R
  P["手机 ChatGPT / Claude"] -. "只读" .-> R
```

- **电脑上的 `ctx`**：一个小工具，AI 工具通过它读写档案。它不调用模型，只负责上传和去掉密码之类的内容。
- **GitHub Actions**：在你的仓库里运行，用你填的模型把新内容整理进对应的档案。
- **两种更新方式**：AI 改完东西主动提交的说明，整理后直接生效；从会话记录里补出来的修改，会开成 Pull Request，你点合并才生效。

## 快速开始

一共 3 步，十分钟左右。准备好这几样：

- GitHub 账号（免费的就行）
- 一个模型 API Key，任何 OpenAI 兼容接口都可以，比如 DeepSeek、OpenRouter、硅基流动。整理档案用便宜的模型就够
- 电脑上装好 [Node.js](https://nodejs.org) 22.13 或更新版本（macOS 可以用 `brew install node`）

### ① 建一个档案库

点这个链接，用模板建一个**私有**仓库（名字随意，可见性一定选 Private）：

**[→ 创建我的档案库](https://github.com/new?template_owner=itsmaige&template_name=contextcards-template&name=my-contextcards&visibility=private)**

建好后，仓库首页有一份「开始使用」清单，后面每做完一步会自动打勾。

### ② 连接电脑

在终端运行：

```sh
curl -fsSL https://raw.githubusercontent.com/itsmaige/contextcards/main/install.sh | sh
```

接下来跟着提示走，大概是这样：

1. **登录 GitHub**：终端显示一个验证码，浏览器打开 `github.com/login/device` 输入，点 Authorize
2. **安装 ContextCards**：第一次用会让你安装 GitHub App。安装页面选 *Only select repositories*，只勾刚才建的档案库
3. **填模型**：接口地址、模型名、API Key。填完会先在本机测一次，再在 GitHub 上实际跑一次
4. **配置 AI 工具**：自动找到电脑上装的 Codex、Claude Code 等，把 ContextCards 加进去
5. **会话采集**：问你要不要开，可以先不开，下面有说明

完成后重启已经打开的 AI 工具。换一台电脑，再跑一次这行命令就行，模型不用重新填。

### ③ 手机（可选）

在 ChatGPT 或 Claude 的设置里打开 GitHub 连接，授权时选这个档案库。之后在对话里让它「看看我的档案」就行。手机上只能读，不能改。

## 日常使用

基本不用管。AI 需要时自己会查，改完会自己交。你偶尔做两件事：

- **看一眼档案库首页**：有档案目录和最近一次整理的情况
- **处理 Pull Request**：从会话里补出来的修改，看着没问题就合并，不对就关掉

想手动改档案，直接在 GitHub 网页上编辑 `cards/` 里的文件就行，改错了在提交历史里能找回来。

<details>
<summary><b>ctx 常用命令</b></summary>

<br>

```
ctx status                          设置进度、档案数、待确认的修改
ctx list [关键词] / ctx show <编号>   查看档案
ctx note "说明" [--slug infra/xxx]   手动提交一条变更
ctx model                           更换模型或 API Key
ctx tools                           新装了 AI 工具后重新配置
ctx collect on|off                  开启 / 关闭会话采集
ctx collect --dry-run               看看会上传什么（不上传）
ctx ignore <目录>                    这个目录下的会话不采集
ctx proxy http://127.0.0.1:7890     通过代理访问 GitHub
ctx update                          更新到最新版本
ctx disconnect                      断开这台电脑，清掉配置和本地数据
```

找不到 `ctx` 命令时，用 `~/.contextcards/bin/ctx`。
</details>

<details>
<summary><b>档案库里都有什么</b></summary>

<br>

```
cards/<分类>/<名字>.md    档案，一份一个文件
inbox/                   刚交上来、还没整理的内容（整理完会自动清空）
contextcards.json        模型、语言、时区、单份档案的字数上限
.contextcards/           索引、运行状态、已连接的电脑
.github/workflows/       整理用的 GitHub Actions
```

API Key 存在仓库 Settings → Secrets 的 `CONTEXTCARDS_API_KEY` 里。
</details>

## 常见问题

<details>
<summary><b>一定要自己的 API Key 吗？</b></summary>

<br>

是的。整理档案需要调用模型，用的是你自己的 Key，费用也走你的账户。便宜的模型每月一般几块钱。Key 只存在仓库 Secrets 里，电脑上不保存。
</details>

<details>
<summary><b>会话采集是什么？要不要开？</b></summary>

<br>

开了之后，电脑上会常驻一个后台小程序（开机自启），每分钟看一次新的 AI 对话，去掉密码等内容后上传，用来补上 AI 忘了提交的修改。这些修改都要你在 GitHub 上合并才生效。

不开也完全能用，AI 照样能查档案、交更新。以后想开运行 `ctx collect on`。
</details>

<details>
<summary><b>为什么 GitHub App 要这么多权限？</b></summary>

<br>

App 只能访问你安装时勾选的仓库。各项权限的用途：

- **Contents**：读写档案
- **Pull requests**：开修改提议
- **Secrets**：把 API Key 存进仓库 Secrets
- **Actions**：触发并查看整理任务
- **Administration**：打开仓库里「允许 Actions 创建 Pull Request」这个开关，新仓库默认是关的
</details>

<details>
<summary><b>要花钱吗？</b></summary>

<br>

GitHub 这边，私有仓库的 Actions 有免费额度，每次整理一般不到一分钟，个人用通常够，具体以 GitHub 当前政策为准。模型费用取决于你选的服务。
</details>

<details>
<summary><b>在国内能用吗？</b></summary>

<br>

需要能连上 GitHub。连不上时打开代理软件的 TUN / 全局模式，或者安装时在命令末尾加 `-s -- --proxy http://127.0.0.1:7890`（端口按你的代理软件填），之后 `ctx` 会一直用这个代理。
</details>

<details>
<summary><b>密码会不会被传上去？</b></summary>

<br>

上传前和整理前各去除一次常见的 Key、Token、私钥、`password=`、「密码：xxx」等写法，但不可能覆盖所有情况。密码建议放在密码管理器里，对话里只提条目名。去掉密码后的内容会发给你填的模型服务商。
</details>

<details>
<summary><b>支持哪些工具和系统？</b></summary>

<br>

| | |
| --- | --- |
| 自动配置 | Codex、Claude Code、Gemini CLI、Antigravity、OpenCode、Cursor |
| 会话采集 | Codex、Claude Code、Antigravity 默认开启；Hermes 默认关闭 |
| 手机 / 网页 | ChatGPT、Claude（通过它们自带的 GitHub 连接，只读） |
| 系统 | macOS、Linux；Windows 需要 WSL |
</details>

## 更新与卸载

- **更新**：`ctx` 开了会话采集会自动更新，也可以手动运行 `ctx update`。档案库里的整理任务始终使用最新的 v1 版本，不用管
- **卸载一台电脑**：`ctx disconnect`，会移除 AI 工具配置、后台服务和本地数据
- **彻底不用了**：每台电脑都 `ctx disconnect`，然后在 GitHub 的 Settings → Applications 里卸载 ContextCards，档案库要不要删随你

<details>
<summary><b>开发</b></summary>

<br>

```
src/action/    GitHub Action：整理收件箱、开 Pull Request、生成档案库首页
src/cli/       电脑上的 ctx：设置、MCP 服务、会话采集
src/shared/    两边共用：档案格式、提示词、模型调用、脱敏
template/      档案库模板
scripts/       打包、发布、端到端测试
```

```sh
npm install
npm test                 # 单元测试
node scripts/e2e.mjs     # 端到端测试（用模拟的 GitHub 和模型）
```

整理档案的提示词在 `src/shared/prompts.mjs`。
</details>

## English

**ContextCards** keeps a small wiki of "current state" cards (your machines, servers, projects and preferences) in a private GitHub repo, shared by all your AI tools over MCP.

- One set of cards for Codex, Claude Code, Gemini CLI, Antigravity, OpenCode and Cursor; ChatGPT / Claude on phone or web can read it through their GitHub connector
- Cards keep only the current state; every change is a Git commit
- AIs submit a short note after changing something, which is merged straight away. An optional background collector scans session logs and opens pull requests for anything missed
- Merging runs in GitHub Actions with your own OpenAI-compatible model. The API key lives in the repo's Secrets, not on your computers
- The local `ctx` tool never calls a model; it only uploads and redacts

**Get started**: [create your archive from the template](https://github.com/new?template_owner=itsmaige&template_name=contextcards-template&name=my-contextcards&visibility=private) (keep it private), then on each computer (macOS / Linux / WSL, Node.js 22.13+) run:

```sh
curl -fsSL https://raw.githubusercontent.com/itsmaige/contextcards/main/install.sh | sh
```

It signs you in to GitHub, installs the ContextCards app on the repo, asks for your model and key, and configures the AI tools it finds.

**Uninstall**: `ctx disconnect` on each computer, then uninstall the ContextCards app in GitHub settings.

## License

[MIT](LICENSE) © itsmaige
