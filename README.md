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
  <img alt="Version" src="https://img.shields.io/badge/version-1.0.1-8A7F72?style=flat-square">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-5B6F9A?style=flat-square">
</p>

<p align="center">
  <a href="#快速开始">快速开始</a> · <a href="#日常使用">日常使用</a> · <a href="#常见问题">常见问题</a> · <a href="#更新与卸载">更新与卸载</a> · <a href="#english">English</a>
</p>

## 这是什么

在 Claude Code 里配置了一个项目，换到 Codex 后，不想再讲一遍项目放在哪、怎么启动？ContextCards 把这些长期有用的资料整理成 Markdown 档案，供不同 AI 工具查阅。

- **电脑上的 `ctx`** 连接 AI 工具，查档案、提交变更说明。设置或更换模型时会从本机发送一次测试请求；日常整理在 GitHub Actions 上运行。
- **档案库**是你自己的 GitHub 私有仓库。模型用你选的接口。普通的小幅修改直接生效，包括按你提交的新值更新版本号、端口、地址等；大幅改写、整卡删除、涉及多个档案、删改注意事项，或原有信息被改掉却没有给出新值时，先生成修改提议（Pull Request）。
- **会话预览默认关闭**。打开后，摘录也只供本机预览。需要补录时，手写并确认一段说明，核对 GitHub 上的提议后再合并。

```mermaid
flowchart LR
  A["AI 工具"] <-->|"查档案、提交说明"| B["本机 ctx"]
  C["可选：本机预览对话"] -->|"仅手写并确认的摘要"| B
  B <-->|"读取、提交"| D["GitHub 私有档案库"]
  D --> E["GitHub Actions + 自选模型"]
  E -->|"普通更新"| D
  E -->|"大幅修改或手动补录"| F["核对提议"]
  F -->|"合并"| D
```

## 快速开始

准备一个 GitHub 账号、一个支持 OpenAI Chat Completions 的模型接口和 API Key，以及 [Node.js](https://nodejs.org) 22.13 或更新版本。支持 macOS、Linux 和 Windows 下的 WSL。

### ① 建一个私有档案库

[从模板创建档案库](https://github.com/new?template_owner=itsmaige&template_name=contextcards-template&name=my-contextcards&visibility=private)。选择 **Private**，默认分支使用 `main`。不要把已有的项目仓库作为档案库。

### ② 连接电脑

在终端运行：

```sh
curl -fsSL https://raw.githubusercontent.com/itsmaige/contextcards/main/install.sh | sh
```

按提示完成 GitHub 设备登录。首次安装 GitHub App 时，选择 **Only select repositories**，只勾选新建的档案库。程序会检查仓库身份、私有状态和默认分支；不能确认时停止。

### ③ 测试模型，连接 AI 工具

1. 确认服务商的 HTTPS 接口地址和模型名，再输入 API Key。不要把密钥写进地址、聊天记录或仓库文件。
2. 本机和 GitHub 分别测试。GitHub 测试失败时，先看仓库的 Actions 页面，修复后运行 `ctx setup`。已完成设置的电脑可用 `ctx model` 更换模型。
3. 选择要接入的 AI 工具，至少连接一个。会话预览可以不开。重启已打开的工具。

其他电脑运行同一条安装命令，选择同一档案库即可复用已通过测试的模型。

### ④ 验证读写

运行 `ctx verify`，把它给出的虚构项目代号交给 AI 记录。等 GitHub 整理完成后，在同一台电脑换一个工具或开新会话，让 AI 查询这个项目的代号。核对回答，再运行一次 `ctx verify`。只有检测到提交和在线读回，首页才会显示已完成。

**手机可选**：在 ChatGPT 或 Claude 的 GitHub 连接里授权这个仓库，用于查阅档案。手机不需要运行 `ctx`。

## 日常使用

在支持的工具里，直接让 AI 查阅档案或提交最终变更。检查仓库首页的档案目录、最近整理和积压数量。收到提议后点 **Files changed** 对比，正确就合并，否则关闭。也可以直接在 GitHub 编辑 `cards/` 下的 Markdown 文件。

```text
ctx status                       查看设置、待确认提议和整理状态
ctx verify                       验证提交与在线读回
ctx list [关键词]                 搜索档案目录
ctx show projects/demo           查看一份档案
ctx note "演示项目使用中文文档"    主动提交一条说明
ctx sync                         补交离线说明，必要时重新触发整理
ctx model                        更换模型或更新凭据
ctx tools                        连接新装的 AI 工具
ctx collect on|off               开关本地会话预览
ctx collect --dry-run            仅在本机预览，不上传、不推进进度
ctx collect                      逐条预览，写摘要、跳过或暂停
ctx ignore <目录>                 本地预览排除此目录
ctx adapters                     查看本地预览来源
ctx update                       更新程序
ctx disconnect                   断开这台电脑并清除本地数据
```

找不到 `ctx` 时，用 `~/.contextcards/bin/ctx`。不能直连 GitHub 时，可使用已有的本机代理；设置命令为 `ctx proxy http://127.0.0.1:7890`，端口按实际情况填写。

## 常见问题

### 哪些内容会离开电脑？

AI 主动提交的说明、手动确认的补录摘要，以及设备名、系统和连接状态会写入私有仓库。整理时，模型服务商会收到说明、档案索引和相关档案正文。程序会遮盖常见凭据，但不能保证识别所有写法。只说明凭据存放位置，不要提交内容。

**私有仓库不是临时存储。** 收件箱清空后，提交的说明仍可能保留在 Git 历史中。关闭提议不会撤回已发送的数据。模型授权与确认的接口、模型名和设置版本一起保存在仓库 Secret `CONTEXTCARDS_API_KEY` 中；电脑本地保存的是 GitHub 登录授权。

### 预览会常驻后台吗？

默认不开启。开启后，后台服务随登录启动，每分钟检查本机新会话，统计可预览数量并尝试补交已确认的离线说明。预览不自动提交对话、工作目录或工具输出。重开时从当前进度开始，关停期间的旧日志不会补采。已排除目录且无法判断目录的片段会跳过。

运行 `ctx collect`，静默三分钟后的会话可在本机查看。输入一段简短说明，核对目标仓库和脱敏结果，再确认提交；回车跳过该条，输入 `/stop` 暂停。没有值得记录的变化时，模型也可能不产生提议。

### 整理失败怎么办？

- 断网时允许读取本库缓存。联网后运行 `ctx sync`；下一次提交或已启用的后台服务也会尝试补交。缓存、离线说明和预览进度按 GitHub 账号与仓库分别保存。
- 每轮最多处理 20 条。临时错误或模型回复不完整时保留原条目，按退避时间等待后续运行。新模板每 3 小时检查一次，不是到点必然执行；每次运行至少计 1 分钟 Actions 用量。连续失败 5 次的条目移到 `inbox/failed/`。修复原因后移回 `inbox/` 可重试。
- 无法创建修改提议时（例如仓库设置不允许工作流创建 Pull Request），整理结果保存在原条目中，间隔 1、3、9、24 小时重试，重试时不再调用模型。在仓库 Settings → Actions → General 勾选 Allow GitHub Actions to create and approve pull requests 后，运行 `ctx sync` 立即重试。
- 切换模型时如果保存中断，或接口信息与授权不一致，整理会停止。用 `ctx model` 重新设置，不要直接改仓库里的服务商地址。
- 形似正常但事实有误的回复仍可能通过检查。关键资料请核对变更，可用 Git 历史恢复原文。

### 需要哪些权限和费用？

GitHub App 只应安装在档案库。Contents 用于读写档案，Pull requests 用于提议，Secrets 用于保存模型设置，Actions 用于触发和查看任务，Administration 用于允许工作流创建提议。请先在仓库中启用 Actions。模型调用及 GitHub Actions 的用量由你的账号承担。

| 功能 | 支持 |
| --- | --- |
| 自动配置 | Codex、Claude Code、Gemini CLI、Antigravity、OpenCode、Cursor |
| 本地预览 | 开启后包含 Codex、Claude Code、Antigravity；Hermes 单独启用 |
| 手机 / 网页 | 通过 ChatGPT、Claude 自带的 GitHub 连接查阅 |

## 更新与卸载

**从 1.0.0 升级**：先在所有旧电脑上关闭自动采集，再更新 `ctx`。在第一台电脑运行 `ctx setup`，重新确认接口并填写一次模型授权，其他电脑重新连接即可。旧版未标明目标的离线说明不会自动发送；用 `ctx sync --legacy` 逐条核对后转成待确认提议。旧版已提交的会话摘录仍在原仓库历史中。

旧仓库引用 `itsmaige/contextcards@v1` 时会跟随整理程序更新，但工作流文件不会自动替换。1.0.0 模板每天定时运行一次；1.0.1 模板每小时一次，且定时运行可能被跳过。可对照[新版工作流](template/.github/workflows/contextcards.yml)手动更新。新增的 `ctx sync` 也可以手动触发。

- 运行 `ctx update` 手动更新。已启用的后台服务也会检查更新。下载的文件须与发布记录中的 SHA-256 校验值一致，否则不安装。
- 断开前先补交待发说明。`ctx disconnect` 会删除这台电脑上所有档案库的本地数据、后台服务和工具接入配置，不会删除 GitHub 档案。
- 彻底停用时，在每台电脑断开，再到 GitHub Settings → Applications 撤销授权、卸载应用。是否删除档案库由你决定。

<details>
<summary>开发和测试</summary>

```sh
npm ci
npm run test:all
```

`src/cli/` 是电脑端程序，`src/action/` 是整理任务，`src/shared/` 是共用规则与提示词，`template/` 是模板。测试使用临时目录、本地 Git 仓库和模拟接口，不需要真实模型授权。

</details>

## English

**ContextCards** shares current-state Markdown cards across AI tools through a private GitHub repository. GitHub Actions organizes short updates using your own OpenAI-compatible provider. Routine changes apply directly. Destructive edits and manually submitted summaries require review.

[Create a private archive](https://github.com/new?template_owner=itsmaige&template_name=contextcards-template&name=my-contextcards&visibility=private) with `main` as the default branch. Install Node.js 22.13+ and run the command in step ②. Authorize only that archive. Confirm the model endpoint, connect a tool, restart it and run `ctx verify` to test a write and a fresh read.

Local conversation preview is off by default. Logs stay local; only a summary you type and confirm is submitted through preview. Submitted notes remain in Git history. Upgrading from 1.0.0? Disable the old collector, update all clients and run `ctx setup` to rebind the provider once. Review unassigned offline notes with `ctx sync --legacy`.

## License

[MIT](LICENSE) © itsmaige
