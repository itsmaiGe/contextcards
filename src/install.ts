// Hands out the ctx command-line tool from this server, so no package registry is needed.
//   curl -fsSL https://<server>/install | sh -s -- --token cc_xxx
import { CLI_FILES, CLI_VERSION } from "./cli-bundle.generated.ts";

const shQuote = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;

export function bundleResponse(): Response {
  return new Response(JSON.stringify({ version: CLI_VERSION, files: CLI_FILES }), {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

export function installScript(origin: string): string {
  return `#!/bin/sh
# ContextCards: install the ctx tool from ${origin} and connect this computer.
# Source: https://github.com/itsmaiGe/contextcards (cli/ and src/install.ts)
set -eu
SERVER=${shQuote(origin)}
DIR="\${CONTEXTCARDS_DIR:-$HOME/.contextcards}"

PROXY=""
prev=""
for a in "$@"; do
  [ "$prev" = "--proxy" ] && PROXY="$a"
  prev="$a"
done

case "$(uname -s)" in
  Darwin|Linux) ;;
  *) echo "目前只支持 macOS 和 Linux（Windows 可以在 WSL 里运行）。"; exit 1 ;;
esac

if ! command -v node >/dev/null 2>&1; then
  echo "需要先安装 Node.js 22.13 或更新版本：https://nodejs.org （macOS 也可以运行 brew install node），装好后重新运行这条命令。"
  exit 1
fi
if ! node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)'; then
  echo "Node.js 版本太旧（$(node -v)），需要 22.13 或更新版本：https://nodejs.org"
  exit 1
fi

TMP="$(mktemp)"
trap 'rm -f "$TMP"' EXIT
if [ -n "$PROXY" ] && [ "$PROXY" != "off" ]; then
  CURL_PROXY="--proxy $PROXY"
else
  CURL_PROXY=""
fi
echo "下载 ctx（${CLI_VERSION}）…"
# shellcheck disable=SC2086
if ! curl -fsSL $CURL_PROXY "$SERVER/cli/bundle.json" -o "$TMP"; then
  echo "下载失败，连不上 $SERVER。"
  echo "在中国大陆，*.workers.dev 地址经常无法直连：打开代理的 TUN / 全局模式后重试，"
  echo "或在 curl 后面加 -x http://127.0.0.1:7890，并在命令末尾加 --proxy http://127.0.0.1:7890（端口按你的代理软件填写）。"
  exit 1
fi

node -e '
const fs = require("fs"), path = require("path");
const [bundleFile, dest] = process.argv.slice(1);
const b = JSON.parse(fs.readFileSync(bundleFile, "utf8"));
fs.rmSync(path.join(dest, "src"), { recursive: true, force: true });
for (const [rel, text] of Object.entries(b.files)) {
  if (!/^src\\/[a-z0-9_\\/.-]+\\.mjs$/i.test(rel) || rel.includes("..")) throw new Error("bad file name " + rel);
  const f = path.join(dest, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true, mode: 0o700 });
  fs.writeFileSync(f, text);
}
fs.writeFileSync(path.join(dest, "package.json"), JSON.stringify({ type: "module", version: b.version }) + "\\n");
' "$TMP" "$DIR/app"
chmod 700 "$DIR"

mkdir -p "$DIR/bin"
cat > "$DIR/bin/ctx" <<LAUNCHER
#!/bin/sh
exec node "$DIR/app/src/cli.mjs" "\\$@"
LAUNCHER
chmod 755 "$DIR/bin/ctx"

LINK=""
for d in "$HOME/.local/bin" /opt/homebrew/bin /usr/local/bin; do
  case ":$PATH:" in *":$d:"*) ;; *) continue ;; esac
  [ -d "$d" ] && [ -w "$d" ] || continue
  if [ -e "$d/ctx" ] || [ -L "$d/ctx" ]; then
    case "$(readlink "$d/ctx" 2>/dev/null || true)" in *contextcards*) ;; *) continue ;; esac
  fi
  ln -sf "$DIR/bin/ctx" "$d/ctx"
  LINK="$d/ctx"
  break
done

if [ -r /dev/tty ] && (: < /dev/tty) 2>/dev/null; then
  node "$DIR/app/src/cli.mjs" connect "$SERVER" "$@" < /dev/tty
else
  node "$DIR/app/src/cli.mjs" connect "$SERVER" "$@" --yes
fi

echo
if [ -n "$LINK" ]; then
  echo "以后可以直接用 ctx 命令，例如：ctx status"
else
  echo "以后用 $DIR/bin/ctx 运行命令，例如：$DIR/bin/ctx status（把 $DIR/bin 加进 PATH 后可以直接用 ctx）"
fi
`;
}
