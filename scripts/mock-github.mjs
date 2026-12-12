// In-memory stand-in for the parts of the GitHub API that ctx uses. For the end-to-end test only.
import http from "node:http";
import nacl from "tweetnacl";
import { openSealedBox } from "../src/cli/sealedbox.mjs";

export function createMockGitHub({ port = 8798, repo = "me/my-contextcards", files = {} } = {}) {
  const state = {
    meta: { id: 700, private: true, default_branch: "main", full_name: repo },
    files: new Map(Object.entries(files)),
    secrets: new Map(),
    workflowPerms: { default_workflow_permissions: "read", can_approve_pull_request_reviews: false },
    repoSettings: {},
    runs: [],
    dispatches: [],
    pulls: [],
    commits: 0,
    log: [],
    token: "ghu_mocktoken1234567890abcdef",
    deviceApproved: true,
  };
  const kp = nacl.box.keyPair();
  const trees = new Map();
  const commits = new Map();
  let seq = 1;
  const head = () => `sha${state.commits}`;

  const server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const url = new URL(req.url, "http://x");
      const p = decodeURIComponent(url.pathname);
      const m = req.method;
      state.log.push(`${m} ${p}`);
      const send = (status, obj) => {
        res.writeHead(status, { "content-type": "application/json" });
        res.end(obj === undefined ? "" : JSON.stringify(obj));
      };
      let data = {};
      try {
        data = body ? (req.headers["content-type"]?.includes("json") ? JSON.parse(body) : Object.fromEntries(new URLSearchParams(body))) : {};
      } catch {}

      // device flow (served on the same host as the "web" base)
      if (p === "/login/device/code") return send(200, { device_code: "dev123", user_code: "ABCD-1234", verification_uri: "http://mock/login/device", interval: 0, expires_in: 60 });
      if (p === "/login/oauth/access_token") return send(200, state.deviceApproved ? { access_token: state.token, token_type: "bearer" } : { error: "authorization_pending" });

      // public release lookup used by `ctx status` and `ctx update`
      if (p === "/releases/latest") return send(200, { tag_name: "v9.9.9", assets: [{ name: "ctx.mjs", browser_download_url: "http://127.0.0.1:8798/missing", digest: "sha256:" + "0".repeat(64) }] });

      if (req.headers.authorization !== `Bearer ${state.token}`) return send(401, { message: "Bad credentials" });
      if (p === "/user") return send(200, { login: "me", id: 123 });
      if (p === "/user/installations") return send(200, { installations: [{ id: 1, app_slug: "contextcards" }] });
      if (p === "/user/installations/1/repositories") return send(200, { repositories: [state.meta] });

      const base = `/repos/${repo}`;
      if (!p.startsWith(base)) return send(404, { message: "Not Found" });
      const rest = p.slice(base.length);

      if (rest === "" && m === "GET") return send(200, state.meta);
      if (rest === "/commits") return send(200, state.files.has(url.searchParams.get("path")) ? [{ sha: head() }] : []);
      if (rest.startsWith("/contents/")) {
        const rel = rest.slice("/contents/".length);
        const sha = (t) => `blob-${Buffer.from(t).length}-${Buffer.from(t).toString("base64").slice(0, 12)}`;
        if (m === "GET") {
          if (state.files.has(rel)) {
            const t = state.files.get(rel);
            if (req.headers.accept?.includes("raw")) {
              res.writeHead(200, { "content-type": "text/plain" });
              return res.end(t);
            }
            return send(200, { type: "file", path: rel, sha: sha(t), encoding: "base64", content: Buffer.from(t).toString("base64") });
          }
          const children = [...state.files.keys()].filter((k) => k.startsWith(rel + "/"));
          if (children.length) return send(200, children.map((k) => ({ name: k.slice(rel.length + 1), path: k, type: "file" })));
          return send(404, { message: "Not Found" });
        }
        if (m === "PUT") {
          const exists = state.files.has(rel);
          if (exists && data.sha !== sha(state.files.get(rel))) return send(409, { message: "sha mismatch" });
          state.files.set(rel, Buffer.from(data.content, "base64").toString("utf8"));
          state.commits++;
          return send(exists ? 200 : 201, { content: { path: rel } });
        }
        if (m === "DELETE") {
          state.files.delete(rel);
          state.commits++;
          return send(200, {});
        }
      }
      if (rest === "/git/ref/heads/main") return send(200, { object: { sha: head() } });
      if (rest.startsWith("/git/commits/") && m === "GET") return send(200, { tree: { sha: "tree-base" } });
      if (rest === "/git/trees" && m === "POST") {
        const id = `tree${seq++}`;
        trees.set(id, data.tree);
        return send(201, { sha: id });
      }
      if (rest === "/git/commits" && m === "POST") {
        const id = `c${seq++}`;
        commits.set(id, { tree: data.tree, parent: data.parents[0] });
        return send(201, { sha: id });
      }
      if (rest === "/git/refs/heads/main" && m === "PATCH") {
        const c = commits.get(data.sha);
        if (c.parent !== head()) return send(422, { message: "Update is not a fast forward" });
        for (const f of trees.get(c.tree)) state.files.set(f.path, f.content);
        state.commits++;
        return send(200, {});
      }
      if (rest === "/actions/permissions") return send(200, { enabled: true });
      if (rest === "/actions/permissions/workflow") {
        if (m === "PUT") Object.assign(state.workflowPerms, data);
        return m === "PUT" ? send(204) : send(200, state.workflowPerms);
      }
      if (rest === "" && m === "PATCH") {
        Object.assign(state.repoSettings, data);
        return send(200, {});
      }
      if (rest === "/actions/secrets/public-key") return send(200, { key_id: "k1", key: Buffer.from(kp.publicKey).toString("base64") });
      if (rest.startsWith("/actions/secrets/")) {
        const name = rest.split("/").pop();
        if (m === "GET") return state.secrets.has(name) ? send(200, { name }) : send(404, { message: "Not Found" });
        if (m === "DELETE") {
          state.secrets.delete(name);
          return send(204);
        }
        if (m === "PUT") {
          if (data.key_id !== "k1") return send(422, { message: "bad key id" });
          const plain = openSealedBox(new Uint8Array(Buffer.from(data.encrypted_value, "base64")), kp.publicKey, kp.secretKey);
          if (!plain) return send(422, { message: "cannot decrypt" });
          state.secrets.set(name, new TextDecoder().decode(plain));
          return send(201, {});
        }
      }
      if (rest.endsWith("/dispatches") && m === "POST") {
        state.dispatches.push(data);
        const run = { id: seq++, status: "completed", conclusion: "success", created_at: new Date().toISOString(), html_url: "http://mock/run" };
        state.runs.unshift(run);
        if (data.inputs?.task === "test") {
          const record = JSON.parse(state.secrets.get("CONTEXTCARDS_API_KEY"));
          const model = JSON.parse(state.files.get("contextcards.json")).model;
          const ok = !!record.key && record.revision === model.revision && record.base_url === model.base_url && record.name === model.name && !state.failCloud;
          state.files.set(".contextcards/status.json", JSON.stringify({ model: { ...model, ok, at: new Date().toISOString(), error: ok ? "" : "测试未通过" } }));
          if (!ok) run.conclusion = "failure";
        }
        return send(204);
      }
      if (rest.includes("/runs") && rest.startsWith("/actions/workflows/")) return send(200, { workflow_runs: state.runs });
      if (rest.startsWith("/actions/runs/")) return send(200, state.runs.find((r) => String(r.id) === rest.split("/").pop()));
      if (rest.startsWith("/pulls")) return send(200, state.pulls);
      return send(404, { message: `mock: ${m} ${rest}` });
    });
  });
  return {
    state,
    start: () => new Promise((r) => server.listen(port, "127.0.0.1", () => r())),
    stop: () => new Promise((r) => { server.closeAllConnections?.(); server.close(() => r()); }),
  };
}
