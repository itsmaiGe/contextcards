import { fileURLToPath } from "node:url";
// Build dist/action.mjs (GitHub Action), dist/ctx.mjs (the ctx tool) and template/README.md.
import fs from "node:fs";
import { build } from "esbuild";
import { renderSection, updateReadme } from "../src/action/readme.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const pkg = JSON.parse(fs.readFileSync(`${root}package.json`, "utf8"));

// Versions must match everywhere.
for (const [file, re] of [
  ["src/cli/cli.mjs", /const VERSION = "([^"]+)"/],
  ["src/action/organize.mjs", /export const VERSION = "([^"]+)"/],
]) {
  const v = fs.readFileSync(`${root}${file}`, "utf8").match(re)?.[1];
  if (v !== pkg.version) throw new Error(`${file} 的版本 ${v} 和 package.json 的 ${pkg.version} 不一致`);
}

const requireShim = 'import { createRequire as __ccCreateRequire } from "node:module"; const require = __ccCreateRequire(import.meta.url);';
const common = { bundle: true, platform: "node", format: "esm", target: "node22", legalComments: "none", logLevel: "warning" };

await build({
  ...common,
  entryPoints: [`${root}src/action/main.mjs`],
  outfile: `${root}dist/action.mjs`,
  banner: { js: `// ContextCards action ${pkg.version} — built from src/action (https://github.com/itsmaige/contextcards)\n${requireShim}` },
});

await build({
  ...common,
  entryPoints: [`${root}src/cli/cli.mjs`],
  outfile: `${root}dist/ctx.mjs`,
  banner: { js: `#!/usr/bin/env node\n// ContextCards ctx ${pkg.version} — built from src/cli (https://github.com/itsmaige/contextcards)\n${requireShim}` },
});
// esbuild keeps the source shebang as well; leave exactly one.
const ctx = fs.readFileSync(`${root}dist/ctx.mjs`, "utf8").split("\n");
fs.writeFileSync(`${root}dist/ctx.mjs`, [ctx[0], ...ctx.slice(1).filter((l) => !l.startsWith("#!"))].join("\n"));
fs.chmodSync(`${root}dist/ctx.mjs`, 0o755);

// Template README: the first workflow run regenerates the marked section with live data.
const intro = `# ContextCards 档案库

这个私有仓库存放 AI 工具共用的档案：你的设备、服务器、项目和使用习惯。AI 工具从这里查阅；改完配置后把结果提交回来，由 GitHub Actions 整理进对应的档案。

- 档案在 \`cards/\` 里，每份是一个 Markdown 文件，也可以直接在网页上修改。
- 普通更新直接生效。手动补录、大幅改写和删除需要先核对 Pull Request。对话原文仅供本机预览；提交的说明会留在 Git 历史中。
- 模型设置在 \`contextcards.json\`，API Key 存在仓库 Secrets 的 \`CONTEXTCARDS_API_KEY\` 里。
- 完整说明见 [ContextCards](https://github.com/itsmaige/contextcards)。
`;
const section = renderSection({ repo: "OWNER/REPO", cards: [], devices: [], status: {}, pending: [], failed: [], config: { timezone: "Asia/Shanghai" } });
fs.writeFileSync(`${root}template/README.md`, updateReadme(intro, section));
console.log(`built ${pkg.version}: dist/action.mjs, dist/ctx.mjs, template/README.md`);
