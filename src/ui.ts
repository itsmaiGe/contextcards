// Single-page owner panel. Plain HTML/CSS/JS, no build step.

export const BASE_CSS = `
:root{--bg:#fff;--fg:#1a1a1a;--muted:#6b6b6b;--line:#e3e3e3;--soft:#f6f6f6;--accent:#1f5fbf;--ok:#1d7a3a;--bad:#b3261e;--add:#e6f4ea;--del:#fdecea}
@media (prefers-color-scheme:dark){:root{--bg:#141414;--fg:#e8e8e8;--muted:#9a9a9a;--line:#2e2e2e;--soft:#1d1d1d;--accent:#7aa7f0;--ok:#6cc58a;--bad:#f08b84;--add:#16301f;--del:#3a1d1b}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif}
input,textarea,select,button{font:inherit;color:inherit}
input[type=text],input[type=password],input[type=url],input[type=number],textarea,select{background:var(--bg);border:1px solid var(--line);border-radius:6px;padding:7px 9px}
textarea{width:100%;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px}
button{background:var(--soft);border:1px solid var(--line);border-radius:6px;padding:6px 12px;cursor:pointer}
button:hover{border-color:var(--muted)}
button.primary{background:var(--accent);border-color:var(--accent);color:var(--bg)}
button.danger{color:var(--bad)}
button:disabled{opacity:.5;cursor:default}
label{display:block;font-size:13px;color:var(--muted)}
.err{color:var(--bad)}
`;

const PANEL_CSS = `
header{display:flex;align-items:center;gap:18px;padding:12px 20px;border-bottom:1px solid var(--line);position:sticky;top:0;background:var(--bg);z-index:2;flex-wrap:wrap}
header b{font-size:16px}
nav{display:flex;gap:4px;flex-wrap:wrap}
nav a{padding:5px 10px;border-radius:6px;color:var(--muted);text-decoration:none;cursor:pointer}
nav a.on{background:var(--soft);color:var(--fg)}
nav .badge{display:inline-block;min-width:18px;padding:0 5px;border-radius:9px;background:var(--accent);color:#fff;font-size:12px;text-align:center;margin-left:4px}
header .right{margin-left:auto;display:flex;gap:8px;flex-shrink:0}header .right button{white-space:nowrap}
main{max-width:980px;margin:0 auto;padding:20px}
.toolbar{display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap;align-items:center}
.toolbar input[type=text]{flex:1;min-width:180px}
.chips a{padding:4px 10px;border:1px solid var(--line);border-radius:14px;cursor:pointer;color:var(--muted);font-size:13px}
.chips a.on{border-color:var(--fg);color:var(--fg)}
.list .item{border-bottom:1px solid var(--line);padding:10px 2px}
.item .head{display:flex;gap:10px;align-items:baseline;cursor:pointer}
.item .title{font-weight:600}
.item .meta{color:var(--muted);font-size:12px;margin-left:auto;white-space:nowrap}
.item .sum{color:var(--muted);font-size:14px}
.detail{margin:10px 0 4px;padding:14px 16px;background:var(--soft);border-radius:8px}
.actions{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}
.md h2{font-size:16px;margin:16px 0 6px}.md h3{font-size:15px;margin:12px 0 4px}.md h1{font-size:18px}
.md p,.md ul,.md ol{margin:6px 0}.md ul,.md ol{padding-left:22px}
.md code{font-family:ui-monospace,Menlo,monospace;font-size:13px;background:var(--bg);padding:1px 4px;border-radius:4px}
.md pre{background:var(--bg);padding:10px;border-radius:6px;overflow:auto}.md pre code{padding:0}
.md table{border-collapse:collapse;margin:8px 0;font-size:14px}.md td,.md th{border:1px solid var(--line);padding:4px 8px;text-align:left}
.diff{font-family:ui-monospace,Menlo,monospace;font-size:12.5px;white-space:pre-wrap;background:var(--bg);border-radius:6px;padding:8px;max-height:480px;overflow:auto}
.diff .a{background:var(--add)}.diff .d{background:var(--del);text-decoration:line-through;opacity:.8}
.muted{color:var(--muted)} .small{font-size:13px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
@media (max-width:640px){.grid{grid-template-columns:1fr}.item .meta{display:none}header{flex-wrap:nowrap;gap:10px;padding:10px 12px}header b{display:none}nav{flex-wrap:nowrap;overflow-x:auto}nav a{white-space:nowrap}main{padding:14px}}
.field{margin-bottom:12px}.field input,.field select{width:100%}
.field label.check{display:flex;gap:8px;align-items:flex-start;color:var(--fg)}.field label.check input{width:auto;margin-top:4px}
.box{border:1px solid var(--line);border-radius:8px;padding:16px;margin-bottom:16px}
.box h3{margin:0 0 10px;font-size:15px}
.code{font-family:ui-monospace,Menlo,monospace;font-size:13px;background:var(--soft);padding:10px;border-radius:6px;word-break:break-all;white-space:pre-wrap}
.toast{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:var(--fg);color:var(--bg);padding:8px 16px;border-radius:6px;font-size:14px;z-index:9}
.login{max-width:360px;margin:16vh auto;padding:0 20px}
.login input{width:100%;margin:8px 0 12px}
.tag{display:inline-block;font-size:12px;color:var(--muted);border:1px solid var(--line);border-radius:4px;padding:0 5px;margin-right:4px}
`;

export function panelHtml(nonce: string): string {
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>ContextCards</title><style>${BASE_CSS}${PANEL_CSS}</style></head>
<body><div id="app"></div><script nonce="${nonce}">${PANEL_JS}</script></body></html>`;
}

const PANEL_JS = String.raw`
const $ = (s, el=document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const CAT = { infra: "设备与服务器", projects: "项目", prefs: "偏好与习惯" };
const SRC = { note: "AI 提交", session: "会话记录", import: "导入", manual: "手动编辑", revert: "回滚", proposal: "确认建议", delete: "删除" };
let state = { tab: "proposals", cat: "", query: "", open: null, overview: null };

async function api(path, opts = {}) {
  const res = await fetch("/api/" + path, { method: opts.method || "GET", headers: opts.body ? { "content-type": "application/json" } : {}, body: opts.body ? JSON.stringify(opts.body) : undefined, credentials: "same-origin" });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== "login") { renderLogin(); throw new Error("请先登录"); }
  if (!res.ok) throw new Error(data.error || ("请求失败 " + res.status));
  return data;
}
function toast(msg) { const t = document.createElement("div"); t.className = "toast"; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2600); }
const fmt = (iso) => iso ? new Date(iso).toLocaleString("zh-CN", { hour12: false }).replace(/:\d\d$/, "") : "";

function md(src) {
  const lines = String(src || "").split("\n"); let out = [], i = 0;
  const inline = (s) => esc(s).replace(/\x60([^\x60]+)\x60/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');
  while (i < lines.length) {
    const l = lines[i];
    if (/^\x60\x60\x60/.test(l)) { const buf = []; i++; while (i < lines.length && !/^\x60\x60\x60/.test(lines[i])) buf.push(lines[i++]); i++; out.push("<pre><code>" + esc(buf.join("\n")) + "</code></pre>"); continue; }
    let m = l.match(/^(#{1,4})\s+(.*)/); if (m) { out.push("<h" + m[1].length + ">" + inline(m[2]) + "</h" + m[1].length + ">"); i++; continue; }
    if (/^\s*\|/.test(l)) { const rows = []; while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(lines[i++]); const cells = r => r.trim().replace(/^\||\|$/g, "").split("|").map(c => c.trim());
      let h = "<table>"; rows.forEach((r, k) => { if (/^\s*\|?\s*:?-{2,}/.test(r)) return; const tag = k === 0 ? "th" : "td"; h += "<tr>" + cells(r).map(c => "<" + tag + ">" + inline(c) + "</" + tag + ">").join("") + "</tr>"; }); out.push(h + "</table>"); continue; }
    if (/^\s*([-*]|\d+\.)\s+/.test(l)) { const ordered = /^\s*\d+\./.test(l); const buf = []; while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) { const ind = lines[i].match(/^\s*/)[0].length; buf.push('<li style="margin-left:' + (ind * 6) + 'px">' + inline(lines[i].replace(/^\s*([-*]|\d+\.)\s+/, "")) + "</li>"); i++; } out.push((ordered ? "<ol>" : "<ul>") + buf.join("") + (ordered ? "</ol>" : "</ul>")); continue; }
    if (!l.trim()) { i++; continue; }
    const buf = []; while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|\s*[-*]\s|\s*\d+\.\s|\s*\||\x60\x60\x60)/.test(lines[i])) buf.push(inline(lines[i++])); out.push("<p>" + buf.join("<br>") + "</p>");
  }
  return '<div class="md">' + out.join("") + "</div>";
}

function diff(a, b) {
  const x = String(a || "").split("\n"), y = String(b || "").split("\n");
  if (x.length * y.length > 400000) return '<div class="diff">' + esc(b) + "</div>";
  const n = x.length, m = y.length, dp = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = x[i] === y[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  let i = 0, j = 0, out = [];
  while (i < n && j < m) { if (x[i] === y[j]) { out.push("<div>" + esc(x[i]) + "&nbsp;</div>"); i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) out.push('<div class="d">' + esc(x[i++]) + "&nbsp;</div>"); else out.push('<div class="a">' + esc(y[j++]) + "&nbsp;</div>"); }
  while (i < n) out.push('<div class="d">' + esc(x[i++]) + "&nbsp;</div>"); while (j < m) out.push('<div class="a">' + esc(y[j++]) + "&nbsp;</div>");
  return '<div class="diff">' + out.join("") + "</div>";
}

function renderLogin(msg) {
  $("#app").innerHTML = '<div class="login"><h2>ContextCards</h2><form id="lf"><label>管理口令<input type="password" id="pc" autocomplete="current-password" autofocus required></label><button class="primary" type="submit">登录</button> <span class="err" id="le">' + esc(msg || "") + "</span></form></div>";
  $("#lf").onsubmit = async (e) => { e.preventDefault(); try { await api("login", { method: "POST", body: { passcode: $("#pc").value } }); start(); } catch (err) { $("#le").textContent = err.message; } };
}

function shell() {
  const o = state.overview || {};
  const tabs = [["proposals", "待确认", o.proposals], ["cards", "档案"], ["activity", "最近变更"], ["devices", "设备与连接"], ["settings", "设置"]];
  $("#app").innerHTML = '<header><b>ContextCards</b><nav>' + tabs.map(([k, n, c]) => '<a href="#' + k + '" data-tab="' + k + '" class="' + (state.tab === k ? "on" : "") + '"' + (state.tab === k ? ' aria-current="page"' : "") + '>' + n + (c ? '<span class="badge">' + c + "</span>" : "") + "</a>").join("") + '</nav><div class="right"><button id="logout">退出</button></div></header><main id="main"></main>';
  document.querySelectorAll("nav a").forEach(a => a.onclick = (e) => { e.preventDefault(); state.tab = a.dataset.tab; state.open = null; route(); });
  $("#logout").onclick = async () => { await api("logout", { method: "POST" }); renderLogin(); };
}

async function refreshOverview() { try { state.overview = await api("overview"); } catch (e) {} }
async function route() { await refreshOverview(); shell(); const main = $("#main");
  if (state.overview && !state.overview.llm_ready && state.tab !== "settings") main.innerHTML = '<div class="box">' + (state.overview.llm_broken ? "API Key 无法解密（管理口令可能改过），请到「设置」重新填写。" : "还没有配置模型。请先到「设置」填写模型接口和 API Key，否则提交的内容不会被整理。") + "</div>"; else main.innerHTML = "";
  const div = document.createElement("div"); main.appendChild(div);
  try { await ({ proposals: viewProposals, cards: viewCards, activity: viewActivity, devices: viewDevices, settings: viewSettings })[state.tab](div); } catch (e) { div.innerHTML = '<p class="err">' + esc(e.message) + "</p>"; } }

async function viewProposals(el) {
  const { proposals } = await api("proposals");
  if (!proposals.length) { el.innerHTML = '<p class="muted">没有待确认的修改。</p>'; return; }
  el.innerHTML = '<div class="list">' + proposals.map(p => {
    const label = { create: "新建", update: "修改", delete: "删除" }[p.action];
    return '<div class="item" data-id="' + p.id + '"><div class="head"><span class="tag">' + label + '</span><span class="title">' + esc(p.title || p.slug) + '</span><span class="muted small">' + esc(p.slug) + '</span><span class="meta">' + (SRC[p.source] || p.source) + " · " + fmt(p.created_at) + '</span></div><div class="sum">' + esc(p.change_note) + "</div>" +
      '<div class="detail">' + (p.action === "delete" ? '<p>删除这份档案。原因：' + esc(p.change_note) + "</p>" : (p.current ? diff(p.current.body_md, p.body_md) : md(p.body_md))) +
      '<div class="edit" hidden><div class="field"><label>标题<input type="text" class="e-title" value="' + esc(p.title) + '"></label></div><div class="field"><label>简介<input type="text" class="e-sum" value="' + esc(p.summary) + '"></label></div><textarea class="e-body" rows="18">' + esc(p.body_md) + "</textarea></div>" +
      '<div class="actions"><button class="primary act-accept">确认</button>' + (p.action !== "delete" ? '<button class="act-edit">改一下再确认</button>' : "") + '<button class="danger act-reject">不要</button></div></div></div>';
  }).join("") + "</div>";
  el.querySelectorAll(".item").forEach(it => { const id = it.dataset.id;
    it.querySelector(".act-accept").onclick = async () => { const ed = it.querySelector(".edit"); const body = ed && !ed.hidden ? { title: it.querySelector(".e-title").value, summary: it.querySelector(".e-sum").value, body_md: it.querySelector(".e-body").value } : {};
      try { const r = await api("proposals/" + id + "/accept", { method: "POST", body }); toast(r.message || "已确认"); route(); } catch (e) { toast(e.message); } };
    it.querySelector(".act-reject").onclick = async () => { await api("proposals/" + id + "/reject", { method: "POST" }); toast("已忽略"); route(); };
    const eb = it.querySelector(".act-edit"); if (eb) eb.onclick = () => { it.querySelector(".edit").hidden = false; eb.remove(); };
  });
}

async function viewCards(el) {
  el.innerHTML = '<div class="toolbar"><input type="text" id="q" placeholder="搜索档案" value="' + esc(state.query) + '"><button id="new">新建</button><button id="imp">导入资料</button></div><div class="toolbar chips">' +
    [["", "全部"], ["infra", CAT.infra], ["projects", CAT.projects], ["prefs", CAT.prefs]].map(([k, n]) => '<a data-cat="' + k + '" class="' + (state.cat === k ? "on" : "") + '">' + n + "</a>").join("") + '</div><div id="imparea"></div><div class="list" id="cl"></div>';
  let timer; $("#q", el).oninput = (e) => { clearTimeout(timer); timer = setTimeout(() => { state.query = e.target.value; loadList(); }, 250); };
  el.querySelectorAll(".chips a").forEach(a => a.onclick = () => { state.cat = a.dataset.cat; el.querySelectorAll(".chips a").forEach(b => b.classList.toggle("on", b === a)); loadList(); });
  $("#new", el).onclick = () => editCard(null);
  $("#imp", el).onclick = () => importForm($("#imparea", el));
  async function loadList() {
    const { cards } = await api("cards?query=" + encodeURIComponent(state.query) + "&category=" + state.cat);
    const cl = $("#cl", el);
    if (!cards.length) { cl.innerHTML = '<p class="muted">' + (state.query || state.cat ? "没有匹配的档案。" : "还没有档案。AI 提交变更、采集器上传会话或导入资料后，这里会出现档案。") + "</p>"; return; }
    cl.innerHTML = cards.map(c => '<div class="item" data-slug="' + esc(c.slug) + '"><div class="head"><span class="title">' + esc(c.title) + '</span><span class="muted small">' + esc(c.slug) + '</span><span class="meta">' + fmt(c.updated_at) + " · 第 " + c.version + ' 版</span></div><div class="sum">' + esc(c.summary) + '</div><div class="slot"></div></div>').join("");
    cl.querySelectorAll(".item .head").forEach(h => h.onclick = () => toggleCard(h.parentElement));
  }
  await loadList();
}

async function toggleCard(it) {
  const slot = it.querySelector(".slot"); if (slot.innerHTML) { slot.innerHTML = ""; return; }
  const { card, revisions } = await api("cards/" + it.dataset.slug);
  slot.innerHTML = '<div class="detail">' + (card.tags.length ? "<div>" + card.tags.map(t => '<span class="tag">' + esc(t) + "</span>").join("") + "</div>" : "") + md(card.body_md) +
    '<div class="actions"><button class="primary c-copy">复制给 AI</button><button class="c-edit">编辑</button><button class="c-hist">历史版本（' + revisions.length + '）</button><button class="danger c-del">删除</button></div><div class="hist"></div></div>';
  slot.querySelector(".c-copy").onclick = async () => { const res = await fetch("/api/cards/" + card.slug + "?format=markdown", { credentials: "same-origin" }); const txt = "以下是我的「" + card.title + "」当前状态档案，请基于它回答，不需要我再重复交代：\n\n" + await res.text(); await navigator.clipboard.writeText(txt); toast("已复制"); };
  slot.querySelector(".c-edit").onclick = () => editCard(card);
  slot.querySelector(".c-del").onclick = async () => { if (!confirm("删除「" + card.title + "」？可以在历史里找回内容。")) return; await api("cards/" + card.slug, { method: "DELETE" }); toast("已删除"); route(); };
  slot.querySelector(".c-hist").onclick = () => { const h = slot.querySelector(".hist"); if (h.innerHTML) { h.innerHTML = ""; return; }
    h.innerHTML = revisions.map(r => '<div class="item"><div class="head"><span>第 ' + r.version + ' 版</span><span class="muted small">' + esc(r.change_note) + '</span><span class="meta">' + (SRC[r.source] || r.source) + " · " + fmt(r.created_at) + '</span></div><div class="actions">' + (r.version !== card.version && r.body_md ? '<button data-v="' + r.version + '" class="r-view">查看差异</button><button data-v="' + r.version + '" class="r-revert">回滚到此版</button>' : "") + '</div><div class="rv"></div></div>').join("");
    h.querySelectorAll(".r-view").forEach(b => b.onclick = () => { const r = revisions.find(x => x.version == b.dataset.v); const rv = b.parentElement.nextElementSibling; rv.innerHTML = rv.innerHTML ? "" : diff(card.body_md, r.body_md); });
    h.querySelectorAll(".r-revert").forEach(b => b.onclick = async () => { if (!confirm("回滚到第 " + b.dataset.v + " 版？")) return; await api("cards/" + card.slug + "/revert", { method: "POST", body: { version: Number(b.dataset.v) } }); toast("已回滚"); route(); });
  };
}

function editCard(card) {
  const main = $("#main"); const isNew = !card;
  main.innerHTML = '<div class="box"><h3>' + (isNew ? "新建档案" : "编辑：" + esc(card.title)) + '</h3><div class="grid">' +
    (isNew ? '<div class="field"><label>分类<select id="e-cat"><option value="infra">' + CAT.infra + '</option><option value="projects">' + CAT.projects + '</option><option value="prefs">' + CAT.prefs + '</option></select></label></div><div class="field"><label>英文名称（小写字母、数字、短横线，例如 home-router）<input type="text" id="e-name"></label></div>' : "") +
    '<div class="field"><label>标题<input type="text" id="e-title" value="' + esc(card?.title || "") + '"></label></div><div class="field"><label>标签（逗号分隔）<input type="text" id="e-tags" value="' + esc((card?.tags || []).join(", ")) + '"></label></div></div>' +
    '<div class="field"><label>简介（一句话）<input type="text" id="e-sum" value="' + esc(card?.summary || "") + '"></label></div><textarea id="e-body" rows="24">' + esc(card?.body_md || "## 现状\n\n## 使用方法\n\n## 注意事项\n\n## 待办\n") + '</textarea><div class="actions"><button class="primary" id="e-save">保存</button><button id="e-cancel">取消</button></div></div>';
  $("#e-cancel").onclick = () => route();
  $("#e-save").onclick = async () => {
    const slug = isNew ? $("#e-cat").value + "/" + $("#e-name").value.trim() : card.slug;
    try { await api("cards/" + slug, { method: "PUT", body: { title: $("#e-title").value, summary: $("#e-sum").value, tags: $("#e-tags").value.split(/[,，]/).map(s => s.trim()).filter(Boolean), body_md: $("#e-body").value, expected_version: card?.version || 0 } }); toast("已保存"); state.tab = "cards"; route(); } catch (e) { toast(e.message); }
  };
}

function importForm(area) {
  if (area.innerHTML) { area.innerHTML = ""; return; }
  area.innerHTML = '<div class="box"><h3>导入已有资料</h3><p class="muted small">选择 .md / .txt 文件，或直接粘贴内容。云端会整理成档案，全部先进「待确认」。导入前请确认里面没有明文密码；系统会自动遮盖常见格式的密钥，但无法保证识别所有写法。</p><input type="file" id="i-files" multiple accept=".md,.txt,.markdown,text/*"><p></p><textarea id="i-text" rows="8" placeholder="或粘贴内容"></textarea><div class="actions"><button class="primary" id="i-go">开始导入</button></div></div>';
  $("#i-go").onclick = async () => { const files = []; for (const f of $("#i-files").files) files.push({ name: f.name, content: await f.text() }); const t = $("#i-text").value.trim(); if (t) files.push({ name: "粘贴内容", content: t });
    if (!files.length) return toast("没有内容"); const r = await api("import", { method: "POST", body: { files } }); toast("已排队 " + r.queued + " 份，整理完会出现在「待确认」"); area.innerHTML = ""; };
}

async function viewActivity(el) {
  const [{ items }, ov] = [await api("inbox"), state.overview];
  el.innerHTML = '<div class="box"><h3>最近的档案变更</h3><div class="list">' + ((ov?.recent || []).map(r => '<div class="item"><div class="head"><span class="title">' + esc(r.title) + '</span><span class="muted small">' + esc(r.slug) + " · 第 " + r.version + ' 版</span><span class="meta">' + (SRC[r.source] || r.source) + " · " + fmt(r.created_at) + '</span></div><div class="sum">' + esc(r.change_note) + "</div></div>").join("") || '<p class="muted">暂无</p>') + "</div></div>" +
    '<div class="box"><h3>处理队列</h3><div class="toolbar"><button id="proc">立即处理</button>' + (ov?.failed ? '<button id="retry">重试失败的 ' + ov.failed + " 条</button>" : "") + '<span class="muted small">后台每 5 分钟自动处理一次</span></div><div class="list">' +
    (items.map(i => '<div class="item"><div class="head"><span class="tag">' + (SRC[i.kind] || i.kind) + '</span><span class="small">' + esc(i.harness || "") + " " + esc(i.cwd || "") + '</span><span class="meta">' + ({ pending: "等待中", processing: "处理中", done: "已完成", failed: "失败" }[i.status] || i.status) + " · " + fmt(i.created_at) + '</span></div><div class="sum">' + esc(i.status === "failed" || (i.status === "pending" && i.error) ? i.error : i.result || i.preview.slice(0, 160)) + "</div></div>").join("") || '<p class="muted">暂无</p>') + "</div></div>";
  $("#proc", el).onclick = async (e) => { e.target.disabled = true; e.target.textContent = "处理中…"; try { const r = await api("inbox/process", { method: "POST" }); toast(r.stopped ? "已停止：" + r.stopped : "处理了 " + r.processed + " 条"); } catch (er) { toast(er.message); } route(); };
  const rb = $("#retry", el); if (rb) rb.onclick = async () => { await api("inbox/retry-failed", { method: "POST" }); toast("已重新排队"); route(); };
}

async function viewDevices(el) {
  const { devices } = await api("devices"); const origin = location.origin; const onDev = location.hostname.endsWith(".workers.dev");
  el.innerHTML = (onDev ? '<div class="box"><h3>关于这个地址</h3><p class="small">现在用的是 Cloudflare 免费提供的 workers.dev 地址。手机 / 网页上的 ChatGPT、Claude 连接器不受影响；但在中国大陆，电脑直连这个地址经常失败，需要开代理。</p><p class="small">想不开代理也能用，可以绑定自己的域名（域名需托管在同一个 Cloudflare 账号）：Cloudflare 后台 →「Workers 和 Pages」→ 点开这个 Worker → 顶部的「域」→「添加域名」，选择域名并填一个子域名，例如 <code>ctx.你的域名.com</code>。绑定后用新地址打开面板，已连接的电脑运行 <code>ctx set-url https://新地址</code>。</p></div>' : "") +
    '<div class="box"><h3>添加一台电脑</h3><div class="toolbar"><input type="text" id="d-name" placeholder="设备名称，例如 家里 Mac mini"><button class="primary" id="d-add">生成连接命令</button></div><div id="d-out"></div></div>' +
    '<div class="box"><h3>连接手机或网页上的 AI（ChatGPT、Claude 等）</h3><p class="small">在 App 的「连接器 / Connectors」里添加自定义连接器，地址填：</p><div class="code">' + esc(origin) + '/mcp</div><p class="small muted">添加后会跳到授权页，输入管理口令并点「允许」即可。</p></div>' +
    '<div class="box"><h3>已连接的设备</h3><div class="list">' + (devices.map(d => '<div class="item"><div class="head"><span class="title">' + esc(d.name) + '</span><span class="muted small">' + esc(d.token_hint) + '</span><span class="meta">' + (d.revoked_at ? "已作废" : (d.last_seen_at ? "最近使用 " + fmt(d.last_seen_at) : "尚未使用")) + "</span></div>" + (d.revoked_at ? '<div class="actions"><button data-del="' + d.id + '">从列表移除</button></div>' : '<div class="actions"><button class="danger" data-id="' + d.id + '">作废令牌</button></div>') + "</div>").join("") || '<p class="muted">暂无</p>') + "</div></div>";
  $("#d-add", el).onclick = async () => { const name = $("#d-name", el).value.trim(); if (!name) return toast("先填设备名称");
    const r = await api("devices", { method: "POST", body: { name } });
    $("#d-out", el).innerHTML = '<p class="small">在这台电脑的终端里运行（令牌只显示这一次）：</p><div class="code" id="d-cmd">curl -fsSL ' + esc(origin) + "/install | sh -s -- --token " + esc(r.token) + '</div><div class="actions"><button id="d-copy">复制命令</button></div><p class="small muted">支持 macOS 和 Linux（Windows 请在 WSL 里运行），需要先安装 Node.js 22.13 或更新版本（nodejs.org）。命令会把 ctx 工具装到 ~/.contextcards，配置这台电脑上的 AI 工具，并安装后台采集。' + (onDev ? "<br>在中国大陆连接 workers.dev 地址需要打开代理的 TUN / 全局模式；或者用 <code>curl -x http://127.0.0.1:端口</code> 下载，并在命令末尾加 <code>--proxy http://127.0.0.1:端口</code>。" : "") + '<br>只想手动配置 MCP：地址 ' + esc(origin) + "/mcp，请求头 Authorization: Bearer &lt;令牌&gt;。</p>";
    $("#d-copy", el).onclick = async () => { await navigator.clipboard.writeText($("#d-cmd", el).textContent); toast("已复制"); };
  };
  el.querySelectorAll("button[data-id]").forEach(b => b.onclick = async () => { if (!confirm("作废后这台设备将无法读写档案，确定？")) return; await api("devices/" + b.dataset.id + "/revoke", { method: "POST" }); toast("已作废"); route(); });
  el.querySelectorAll("button[data-del]").forEach(b => b.onclick = async () => { await api("devices/" + b.dataset.del, { method: "DELETE" }); route(); });
}

async function viewSettings(el) {
  const { settings: s } = await api("settings");
  const presets = [["DeepSeek", "https://api.deepseek.com/v1", "deepseek-chat"], ["OpenAI", "https://api.openai.com/v1", "gpt-5-mini"], ["Gemini", "https://generativelanguage.googleapis.com/v1beta/openai", "gemini-2.5-flash"], ["OpenRouter", "https://openrouter.ai/api/v1", ""]];
  el.innerHTML = '<div class="box"><h3>整理档案用的模型</h3><p class="small muted">任何兼容 OpenAI Chat Completions 的接口都可以。API Key 加密保存在你自己的 Cloudflare 数据库里。</p><div class="toolbar">' + presets.map((p, i) => '<button data-p="' + i + '">' + p[0] + "</button>").join("") + '</div>' +
    '<div class="field"><label>接口地址<input type="url" id="s-url" value="' + esc(s.llm_base_url) + '"></label></div><div class="field"><label>模型名称<input type="text" id="s-model" value="' + esc(s.llm_model) + '"></label></div>' +
    '<div class="field"><label>API Key ' + (s.llm_api_key_set ? "（已保存 " + esc(s.llm_api_key_hint) + "，留空表示不修改）" : s.llm_api_key_broken ? '<span class="err">（无法解密，请重新填写）</span>' : "（未填写）") + '<input type="password" id="s-key" autocomplete="off"></label></div></div>' +
    '<div class="box"><h3>整理规则</h3><div class="field"><label class="check"><input type="checkbox" id="s-notes"' + (s.auto_apply_notes ? " checked" : "") + '> AI 主动提交的变更直接生效（不勾选则先进「待确认」）</label></div><div class="field"><label class="check"><input type="checkbox" id="s-sessions"' + (s.auto_apply_sessions ? " checked" : "") + '> 从会话记录中发现的变更直接生效（不建议勾选）</label></div>' +
    '<div class="grid"><div class="field"><label>单份档案正文字数上限<input type="number" id="s-max" min="500" max="20000" value="' + s.card_max_chars + '"></label></div><div class="field"><label>档案语言<input type="text" id="s-lang" value="' + esc(s.card_language) + '"></label></div></div></div>' +
    '<div class="actions"><button class="primary" id="s-save">保存</button><button id="s-test">测试模型连接</button><span id="s-msg" class="small"></span></div>';
  el.querySelectorAll("button[data-p]").forEach(b => b.onclick = () => { const p = presets[b.dataset.p]; $("#s-url", el).value = p[1]; if (p[2]) $("#s-model", el).value = p[2]; });
  const save = () => api("settings", { method: "PUT", body: { llm_base_url: $("#s-url", el).value, llm_model: $("#s-model", el).value, llm_api_key: $("#s-key", el).value, auto_apply_notes: $("#s-notes", el).checked, auto_apply_sessions: $("#s-sessions", el).checked, card_max_chars: Number($("#s-max", el).value), card_language: $("#s-lang", el).value } });
  $("#s-save", el).onclick = async () => { try { await save(); toast("已保存"); route(); } catch (e) { toast(e.message); } };
  $("#s-test", el).onclick = async () => { const msg = $("#s-msg", el); msg.textContent = "测试中…"; msg.className = "small";
    try { await save(); const r = await api("settings/test", { method: "POST" }); msg.textContent = r.ok ? "连接正常（" + r.ms + " 毫秒）" : "失败：" + (r.error || "返回内容不对"); msg.className = "small " + (r.ok ? "" : "err"); } catch (e) { msg.textContent = e.message; msg.className = "small err"; } };
}

async function start() { try { await api("whoami"); } catch (e) { return; } route(); }
start();
`;
