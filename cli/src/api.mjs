export async function call(cfg, path, { method = "GET", body } = {}) {
  const url = `${cfg.server.replace(/\/+$/, "")}/api/${path}`;
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: { authorization: `Bearer ${cfg.token}`, ...(body ? { "content-type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(30_000),
    });
  } catch (e) {
    throw new Error(`连不上服务器 ${cfg.server}：${e.cause?.code || e.message}`);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `服务器返回 ${res.status}`);
  return data;
}
