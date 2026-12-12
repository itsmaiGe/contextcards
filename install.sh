#!/bin/sh
# ContextCards: install the ctx tool and set up this computer.
#   curl -fsSL https://raw.githubusercontent.com/itsmaige/contextcards/main/install.sh | sh
# Options are passed to `ctx setup`, e.g.  ... | sh -s -- --proxy http://127.0.0.1:7890
set -eu
DIR="${CONTEXTCARDS_DIR:-$HOME/.contextcards}"
URL="${CONTEXTCARDS_DOWNLOAD:-https://github.com/itsmaige/contextcards/releases/latest/download/ctx.mjs}"
API="https://api.github.com/repos/itsmaige/contextcards/releases/latest"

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

mkdir -p "$DIR/app" "$DIR/bin"
chmod 700 "$DIR"
TMP="$DIR/app/ctx.download.mjs"
get() {
  if [ -n "$PROXY" ] && [ "$PROXY" != "off" ]; then curl -fsSL --proxy "$PROXY" "$@"; else curl -fsSL "$@"; fi
}
# Read the download address and SHA-256 of ctx.mjs from the same release record, so the two
# always match. If the lookup fails, download the latest release without the checksum.
WANT=""
if [ -z "${CONTEXTCARDS_DOWNLOAD:-}" ]; then
  INFO="$(get "$API" 2>/dev/null | node -e '
    let meta; try { meta = JSON.parse(require("fs").readFileSync(0, "utf8")); } catch { process.exit(0); }
    const a = (meta.assets || []).find((x) => x.name === "ctx.mjs");
    const sha = /^sha256:([0-9a-f]{64})$/i.exec(a?.digest || "")?.[1];
    if (a?.browser_download_url && sha) console.log(sha.toLowerCase() + " " + a.browser_download_url);
  ' 2>/dev/null || true)"
  if [ -n "$INFO" ]; then
    WANT="${INFO%% *}"
    URL="${INFO#* }"
  fi
fi
echo "下载 ctx…"
OK=0; get "$URL" -o "$TMP" && OK=1
if [ "$OK" != 1 ] || ! grep -q "ContextCards" "$TMP"; then
  rm -f "$TMP"
  echo "下载失败，连不上 GitHub。"
  echo "在中国大陆可能需要代理：打开代理软件的 TUN / 全局模式后重试，"
  echo "或者在命令末尾加 -s -- --proxy http://127.0.0.1:7890（端口按你的代理软件填写）。"
  exit 1
fi
if [ -n "$WANT" ] && [ "$(node -e 'process.stdout.write(require("crypto").createHash("sha256").update(require("fs").readFileSync(process.argv[1])).digest("hex"))' "$TMP")" != "$WANT" ]; then
  rm -f "$TMP"
  echo "下载的文件和 GitHub 发布记录的校验值不一致，已停止安装。请重新运行这条命令。"
  exit 1
fi
# A cut-off download fails this syntax check.
if ! node --check "$TMP" 2>/dev/null; then
  rm -f "$TMP"
  echo "下载的文件不完整，已停止安装。请重新运行这条命令。"
  exit 1
fi
mv "$TMP" "$DIR/app/ctx.mjs"

cat > "$DIR/bin/ctx" <<LAUNCHER
#!/bin/sh
exec node "$DIR/app/ctx.mjs" "\$@"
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
  node "$DIR/app/ctx.mjs" setup "$@" < /dev/tty
else
  node "$DIR/app/ctx.mjs" setup "$@" --yes
fi

echo
if [ -n "$LINK" ]; then
  echo "以后可以直接用 ctx 命令，例如：ctx status"
else
  echo "以后用 $DIR/bin/ctx 运行命令，例如：$DIR/bin/ctx status（把 $DIR/bin 加进 PATH 后可以直接用 ctx）"
fi
