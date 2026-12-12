<p align="center">
  <img src="docs/logo.svg" width="72" alt="ContextCards">
</p>

<h1 align="center">ContextCards</h1>

<p align="center">让不同的 AI 工具共用同一份背景资料</p>

<p align="center">
  <img alt="MCP" src="https://img.shields.io/badge/MCP-Codex%20%7C%20Claude%20%7C%20Gemini%20%7C%20Cursor-5B6F9A?style=flat-square">
  <img alt="Version" src="https://img.shields.io/badge/version-1.0.3-8A7F72?style=flat-square">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-5B6F9A?style=flat-square">
</p>

你的设备、服务器、项目和习惯整理成一份份档案，存在你自己的 GitHub 私有仓库里。AI 工具干活前查档案，改完把结果交回来，GitHub Actions 用你的模型更新档案。

## 开始使用

需要：GitHub 账号、一个 OpenAI 兼容的模型 API Key、Node.js 22.13+（macOS / Linux / WSL）。

1. [用模板建一个私有档案库](https://github.com/new?template_owner=itsmaige&template_name=contextcards-template&name=my-contextcards&visibility=private)
2. 在终端运行，按提示登录 GitHub、安装 App（只选档案库）、填模型：
   ```sh
   curl -fsSL https://raw.githubusercontent.com/itsmaige/contextcards/main/install.sh | sh
   ```
3. 重启 AI 工具，运行 `ctx verify` 按提示验证。

手机上在 ChatGPT 或 Claude 里打开 GitHub 连接、选这个仓库即可查阅（只读）。

## 命令

```
ctx status
ctx verify
ctx list [关键词]
ctx show infra/home-router
ctx note "说明"
ctx sync                  补交离线时存下的说明
ctx model                 更换模型或 API Key
ctx tools                 新装 AI 工具后重新配置
ctx collect on|off        本地会话预览（默认关闭）
ctx collect               查看本地会话，手写摘要补录
ctx ignore <目录>
ctx proxy http://127.0.0.1:7890
ctx update
ctx disconnect
```

## 须知

- 普通更新直接生效。删除档案、大幅改写、删改注意事项、原有信息被改掉却没给新值时，会开 Pull Request，合并后才生效。
- API Key 只存在仓库 Secrets 里，模型费用走你自己的账户。
- 上传前会遮盖常见的密码和 Key，但不保证全部识别；提交过的说明会留在 Git 历史里。
- 会话原文只留在本机，不会自动上传。
- 国内连不上 GitHub 时，在安装命令末尾加 `-s -- --proxy http://127.0.0.1:7890`。
- 无法创建 Pull Request 时，在仓库 Settings → Actions → General 勾选 *Allow GitHub Actions to create and approve pull requests*，再运行 `ctx sync`。

## 更新与卸载

- `ctx update` 更新电脑上的 ctx；档案库里的整理程序跟随 `itsmaige/contextcards@v1` 自动更新。各版本说明见 [docs](docs/)。
- `ctx disconnect` 移除这台电脑上的配置，不动 GitHub 上的档案。彻底不用时，再到 GitHub Settings → Applications 卸载 ContextCards。

## 开发

```sh
npm ci
npm run test:all
```

## English

ContextCards keeps "current state" cards about your machines, servers, projects and preferences in a private GitHub repo, shared by your AI tools over MCP. GitHub Actions merges submitted notes with your own OpenAI-compatible model; risky edits open a pull request.

[Create your archive](https://github.com/new?template_owner=itsmaige&template_name=contextcards-template&name=my-contextcards&visibility=private) (private), then run on each computer (Node.js 22.13+):

```sh
curl -fsSL https://raw.githubusercontent.com/itsmaige/contextcards/main/install.sh | sh
```

## License

[MIT](LICENSE) © itsmaige
