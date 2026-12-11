// Minimal GitHub REST client for the Action (uses the workflow's GITHUB_TOKEN).
export function makeApi(token, base = process.env.GITHUB_API_URL || "https://api.github.com", fetchImpl = fetch) {
  return async function api(method, path, body) {
    const res = await fetchImpl(`${base}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        accept: "application/vnd.github+json",
        "x-github-api-version": "2022-11-28",
        "user-agent": "contextcards-action",
        ...(body ? { "content-type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(30_000),
    });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    if (!res.ok) {
      const err = new Error(`GitHub ${method} ${path} 返回 ${res.status}：${typeof data === "object" ? data?.message : String(data).slice(0, 200)}`);
      err.status = res.status;
      throw err;
    }
    return data;
  };
}
