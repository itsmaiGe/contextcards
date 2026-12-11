# ContextCards 档案库

这个私有仓库存放 AI 工具共用的档案：你的设备、服务器、项目和使用习惯。AI 工具从这里查阅；改完配置后把结果提交回来，由 GitHub Actions 整理进对应的档案。

- 档案在 `cards/` 里，每份是一个 Markdown 文件，也可以直接在网页上修改。
- 普通更新直接生效。手动补录、大幅改写和删除需要先核对 Pull Request。对话原文仅供本机预览；提交的说明会留在 Git 历史中。
- 模型设置在 `contextcards.json`，API Key 存在仓库 Secrets 的 `CONTEXTCARDS_API_KEY` 里。
- 完整说明见 [ContextCards](https://github.com/itsmaige/contextcards)。

<!-- contextcards:start -->
## 开始使用

- [x] **① 创建档案库**
- [ ] **② 连接电脑**：在电脑终端运行下面这行命令，按提示登录 GitHub、选择这个仓库、填写模型 API Key。

  ```sh
  curl -fsSL https://raw.githubusercontent.com/itsmaige/contextcards/main/install.sh | sh
  ```

- [ ] **③ 模型测试**：第 ② 步结束时会自动测试，通过后这里会打勾。
- [ ] **④ AI 读写验证**：运行 `ctx verify`，按提示提交测试资料，在新会话读回后再运行一次。
- **手机（可选）**：在 ChatGPT 或 Claude 的设置里打开 GitHub 连接，授权时选择这个仓库，之后在对话里让它查阅档案即可（只读）。

## 档案

还没有档案。连接电脑后，AI 工具提交的内容会整理到这里。

## 状态

- **待确认**：没有

<sub>这一段由 [ContextCards](https://github.com/itsmaige/contextcards) 自动生成，修改会被覆盖；写在标记之外的内容会保留。</sub>
<!-- contextcards:end -->
