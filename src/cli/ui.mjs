// Small terminal helpers: prompts, hidden input, opening the browser.
import readline from "node:readline/promises";
import { spawn, spawnSync } from "node:child_process";

export const interactive = () => !!(process.stdin.isTTY && process.stdout.isTTY);
const color = (code) => (s) => (process.stdout.isTTY && !process.env.NO_COLOR ? `\x1b[${code}m${s}\x1b[0m` : String(s));
export const bold = color("1");
export const dim = color("2");
export const green = color("32");
export const yellow = color("33");
export const red = color("31");

export const ok = (s) => console.log(`  ${green("✓")} ${s}`);
export const warn = (s) => console.log(`  ${yellow("!")} ${s}`);
export const info = (s) => console.log(`  ${s}`);
export const step = (n, total, s) => console.log(`\n${bold(`[${n}/${total}] ${s}`)}`);

export async function ask(q, def = "") {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    const a = (await rl.question(def ? `${q}（回车使用 ${def}）：` : `${q}：`)).trim();
    return a || def;
  } finally {
    rl.close();
  }
}

export async function confirm(q, def = true) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    const a = (await rl.question(`${q} ${def ? "[Y/n]" : "[y/N]"} `)).trim().toLowerCase();
    return a ? a.startsWith("y") : def;
  } finally {
    rl.close();
  }
}

export async function choose(q, options) {
  options.forEach((o, i) => console.log(`    ${i + 1}. ${o}`));
  for (;;) {
    const a = Number(await ask(q, "1"));
    if (Number.isInteger(a) && a >= 1 && a <= options.length) return a - 1;
  }
}

/** Read a line without echoing it (for API keys). Handles paste. */
export function askHidden(q) {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    process.stdout.write(q);
    let value = "";
    const wasRaw = stdin.isRaw;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    const onData = (chunk) => {
      const s = chunk.replace(/\x1b\[20[01]~/g, ""); // bracketed paste markers
      for (const ch of s) {
        if (ch === "\r" || ch === "\n") {
          stdin.removeListener("data", onData);
          stdin.setRawMode(wasRaw);
          stdin.pause();
          process.stdout.write(value ? dim(`（已输入 ${value.length} 个字符）\n`) : "\n");
          return resolve(value.trim());
        }
        if (ch === "\u0003") {
          stdin.setRawMode(wasRaw);
          process.stdout.write("\n");
          process.exit(130);
        }
        if (ch === "\u007f" || ch === "\b") value = value.slice(0, -1);
        else if (ch >= " ") value += ch;
      }
    };
    stdin.on("data", onData);
  });
}

export function openUrl(url) {
  if (process.env.CONTEXTCARDS_NO_BROWSER) return false;
  const cmd = process.platform === "darwin" ? "open" : process.platform === "linux" ? "xdg-open" : null;
  if (!cmd) return false;
  try {
    const p = spawn(cmd, [url], { stdio: "ignore", detached: true });
    p.on("error", () => {});
    p.unref();
    return true;
  } catch {
    return false;
  }
}

export function copyText(text) {
  const cmd = process.platform === "darwin" ? ["pbcopy"] : process.platform === "linux" ? ["xclip", "-selection", "clipboard"] : null;
  if (!cmd || process.env.CONTEXTCARDS_NO_BROWSER) return false;
  try {
    return spawnSync(cmd[0], cmd.slice(1), { input: text, stdio: ["pipe", "ignore", "ignore"] }).status === 0;
  } catch {
    return false;
  }
}
