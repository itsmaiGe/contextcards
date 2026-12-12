// GitHub access for ctx: device login (GitHub App "ContextCards"), contents, secrets, workflow runs.
import { scopeDir } from "./paths.mjs";
import { encryptSecret } from "./sealedbox.mjs";
import { CONFIG_PATH, WORKFLOW_FILE } from "../shared/cards.mjs";

export const API = () => (process.env.CONTEXTCARDS_GITHUB_API || "https://api.github.com").replace(/\/+$/, "");
export const WEB = () => (process.env.CONTEXTCARDS_GITHUB_WEB || "https://github.com").replace(/\/+$/, "");
export const APP = {
  clientId: process.env.CONTEXTCARDS_CLIENT_ID || "Iv23lixtHuxheCu2gGUD",
  slug: process.env.CONTEXTCARDS_APP_SLUG || "contextcards",
};
export const SECRET_NAME = "CONTEXTCARDS_API_KEY";
export const TEMPLATE = { owner: "itsmaige", name: "contextcards-template" };
export const newRepoUrl = () =>
  `${WEB()}/new?template_owner=${TEMPLATE.owner}&template_name=${TEMPLATE.name}&name=my-contextcards&visibility=private`;
export const installUrl = () => `${WEB()}/apps/${APP.slug}/installations/new`;

export class GhError extends Error {
  constructor(message, status = 0, extra = {}) {
    super(message);
    this.status = status;
    Object.assign(this, extra);
  }
}

export function networkHint() {
  return "在中国大陆访问 GitHub 可能需要代理：打开代理软件的 TUN / 全局模式，或运行 ctx proxy http://127.0.0.1:7890（端口按你的代理软件填写）。";
}

async function request(url, init, what) {
  try {
    return await fetch(url, { ...init, redirect: "error", signal: AbortSignal.timeout(init.timeout || 30_000) });
  } catch (e) {
    const why = e?.name === "TimeoutError" ? "超时" : e?.cause?.code || e?.cause?.message || e?.message;
    throw new GhError(`连不上 GitHub（${what}：${why}）。${networkHint()}`, 0, { network: true });
  }
}

/** REST call. Returns parsed JSON (or text with raw: true); null for 404 when allow404. */
export async function gh(token, method, path, { body, raw = false, allow404 = false, timeout } = {}) {
  const url = path.startsWith("http") ? path : `${API()}${path}`;
  const res = await request(
    url,
    {
      method,
      timeout,
      headers: {
        accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
        "x-github-api-version": "2022-11-28",
        "user-agent": "contextcards-ctx",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(body ? { "content-type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    },
    `${method} ${path.split("?")[0]}`,
  );
  if (res.status === 404 && allow404) return null;
  if (res.status === 204) return null;
  const text = await res.text();
  if (!res.ok) {
    let msg = text;
    try {
      msg = JSON.parse(text).message || text;
    } catch {}
    if (res.status === 401) throw new GhError("GitHub 登录已失效或被撤销，请运行 ctx setup 重新登录。", 401);
    throw new GhError(`GitHub 返回 ${res.status}（${method} ${path.split("?")[0]}）：${String(msg).slice(0, 300)}`, res.status);
  }
  if (raw) return text;
  return text ? JSON.parse(text) : null;
}

// ---------- device login ----------

export async function startDeviceLogin() {
  const res = await request(
    `${WEB()}/login/device/code`,
    { method: "POST", headers: { accept: "application/json", "content-type": "application/x-www-form-urlencoded", "user-agent": "contextcards-ctx" }, body: new URLSearchParams({ client_id: APP.clientId }) },
    "登录",
  );
  const d = await res.json().catch(() => ({}));
  if (!res.ok || !d.device_code) throw new GhError(`GitHub 登录失败：${d.error_description || d.error || res.status}`);
  return d; // { device_code, user_code, verification_uri, interval, expires_in }
}

export async function finishDeviceLogin(d, { sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  let interval = Math.max(5, Number(d.interval) || 5);
  const deadline = Date.now() + (Number(d.expires_in) || 900) * 1000;
  while (Date.now() < deadline) {
    await sleep(interval * 1000);
    const res = await request(
      `${WEB()}/login/oauth/access_token`,
      {
        method: "POST",
        headers: { accept: "application/json", "content-type": "application/x-www-form-urlencoded", "user-agent": "contextcards-ctx" },
        body: new URLSearchParams({ client_id: APP.clientId, device_code: d.device_code, grant_type: "urn:ietf:params:oauth:grant-type:device_code" }),
      },
      "登录",
    );
    const r = await res.json().catch(() => ({}));
    if (r.access_token) return r.access_token;
    if (r.error === "authorization_pending") continue;
    if (r.error === "slow_down") {
      interval = Number(r.interval) || interval + 5;
      continue;
    }
    if (r.error === "expired_token") throw new GhError("验证码已过期，请重新运行。");
    if (r.error === "access_denied") throw new GhError("你在浏览器里取消了授权。");
    throw new GhError(`GitHub 登录失败：${r.error_description || r.error || res.status}`);
  }
  throw new GhError("验证码已过期，请重新运行。");
}

// ---------- repositories ----------

/** Repositories the ContextCards app is installed on and the user can access. */
export async function installedRepos(token) {
  const inst = await gh(token, "GET", "/user/installations?per_page=100");
  const out = [];
  for (const i of inst?.installations || []) {
    if (i.app_slug && i.app_slug !== APP.slug) continue;
    const r = await gh(token, "GET", `/user/installations/${i.id}/repositories?per_page=100`);
    for (const repo of r?.repositories || []) out.push({ id: repo.id, full_name: repo.full_name, private: repo.private, visibility: repo.visibility, default_branch: repo.default_branch, html_url: repo.html_url });
  }
  return out;
}

export function eligible(repo) {
  return repo?.private === true && (!repo.visibility || repo.visibility === "private") && repo.default_branch === "main" && Number.isSafeInteger(repo.id) && repo.id > 0;
}

export async function assertPrivate(cfg) {
  scopeDir(cfg);
  const user = await gh(cfg.token, "GET", "/user");
  if (user?.id !== cfg.userId) throw new GhError("GitHub 账号已改变，请重新运行 ctx setup。");
  const repo = await gh(cfg.token, "GET", "/repos/" + cfg.repo);
  if (!eligible(repo) || repo.id !== cfg.repoId || repo.full_name !== cfg.repo) {
    throw new GhError("档案库身份、私有状态或 main 默认分支无法确认，已停止。请检查后运行 ctx setup。");
  }
}

export async function isArchive(token, repo) {
  return !!(await gh(token, "GET", `/repos/${repo}/contents/${CONFIG_PATH}`, { allow404: true }));
}

const encPath = (p) => p.split("/").map(encodeURIComponent).join("/");

/** { text, sha } or null when the file does not exist. */
export async function getFile(token, repo, path) {
  const meta = await gh(token, "GET", `/repos/${repo}/contents/${encPath(path)}`, { allow404: true });
  if (!meta || Array.isArray(meta)) return null;
  const text = meta.content != null && meta.encoding === "base64" ? Buffer.from(meta.content, "base64").toString("utf8") : await gh(token, "GET", `/repos/${repo}/contents/${encPath(path)}`, { raw: true });
  return { text, sha: meta.sha };
}

export async function putFile(token, repo, path, text, message, sha) {
  return gh(token, "PUT", `/repos/${repo}/contents/${encPath(path)}`, {
    body: { message, content: Buffer.from(text, "utf8").toString("base64"), ...(sha ? { sha } : {}) },
  });
}

export async function deleteFile(token, repo, path, message) {
  const f = await gh(token, "GET", `/repos/${repo}/contents/${encPath(path)}`, { allow404: true });
  if (!f?.sha) return false;
  await gh(token, "DELETE", `/repos/${repo}/contents/${encPath(path)}`, { body: { message, sha: f.sha } });
  return true;
}

// ---------- settings, secrets, workflow ----------

/** Allow PRs only on a verified archive. Do not change unrelated repository settings. */
export async function prepareRepo(cfg) {
  await assertPrivate(cfg);
  const { token, repo } = cfg;
  const perms = await gh(token, "GET", `/repos/${repo}/actions/permissions`);
  if (perms?.enabled !== true) throw new GhError("仓库未开启 GitHub Actions，请先在仓库设置中确认。");
  const wf = await gh(token, "GET", `/repos/${repo}/actions/permissions/workflow`);
  if (!wf?.can_approve_pull_request_reviews) {
    await gh(token, "PUT", `/repos/${repo}/actions/permissions/workflow`, {
      body: { default_workflow_permissions: wf?.default_workflow_permissions || "read", can_approve_pull_request_reviews: true },
    });
  }
}

export async function secretExists(token, repo, name = SECRET_NAME) {
  return !!(await gh(token, "GET", `/repos/${repo}/actions/secrets/${name}`, { allow404: true }));
}

export async function setSecret(token, repo, value, name = SECRET_NAME) {
  const pk = await gh(token, "GET", `/repos/${repo}/actions/secrets/public-key`);
  await gh(token, "PUT", `/repos/${repo}/actions/secrets/${name}`, { body: { encrypted_value: encryptSecret(value, pk.key), key_id: pk.key_id } });
}

export async function deleteSecret(token, repo, name = SECRET_NAME) {
  await gh(token, "DELETE", `/repos/${repo}/actions/secrets/${name}`, { allow404: true });
}

export async function dispatch(token, repo, task) {
  await gh(token, "POST", `/repos/${repo}/actions/workflows/${WORKFLOW_FILE}/dispatches`, { body: { ref: "main", inputs: { task } } });
}

const dispatchRuns = (token, repo) => gh(token, "GET", `/repos/${repo}/actions/workflows/${WORKFLOW_FILE}/runs?event=workflow_dispatch&per_page=10`);

/** IDs of recent manual runs, taken before dispatching so waitForRun can skip them. */
export async function recentRunIds(token, repo) {
  return new Set(((await dispatchRuns(token, repo))?.workflow_runs || []).map((r) => r.id));
}

/** Wait for a new workflow_dispatch run started at or after `since`. Returns the finished run, or null on timeout. */
export async function waitForRun(token, repo, since, { timeoutMs = 240_000, onTick = () => {}, known = new Set() } = {}) {
  const deadline = Date.now() + timeoutMs;
  let run = null;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 5000));
    onTick();
    if (!run) {
      const list = await dispatchRuns(token, repo);
      // Oldest new run first: the one this dispatch started, not a later one.
      run = (list?.workflow_runs || []).filter((r) => !known.has(r.id) && new Date(r.created_at).getTime() >= since - 15_000).pop() || null;
      if (!run) continue;
    }
    run = await gh(token, "GET", `/repos/${repo}/actions/runs/${run.id}`);
    if (run.status === "completed") return run;
  }
  return null;
}
