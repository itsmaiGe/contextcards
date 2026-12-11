// OpenAI-compatible Chat Completions client that expects a JSON object reply.

export class LlmError extends Error {
  constructor(message, retryable, status) {
    super(message);
    this.retryable = retryable;
    this.status = status;
  }
}

export const GITHUB_MODELS = { base_url: "https://models.github.ai/inference", name: "openai/gpt-4.1" };

/** Extract the first JSON object from a model reply (tolerates code fences and prose). */
export function extractJson(text) {
  const t = String(text).trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  try {
    return JSON.parse(t);
  } catch {}
  const start = t.indexOf("{");
  const end = t.lastIndexOf("}");
  if (start >= 0 && end > start) {
    try {
      return JSON.parse(t.slice(start, end + 1));
    } catch {}
  }
  throw new LlmError("模型返回的内容不是有效的 JSON", true);
}

/**
 * model: { base_url, name, api_key }
 */
export async function chatJson(model, system, user, { maxTokens = 4096, timeoutMs = 120_000, fetchImpl = fetch } = {}) {
  if (!model?.api_key) throw new LlmError("还没有填写 API Key", false);
  const url = `${String(model.base_url).replace(/\/+$/, "")}/chat/completions`;
  const base = {
    model: model.name,
    temperature: 0.1,
    max_tokens: maxTokens,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  };
  const attempt = async (withJsonMode) => {
    const body = withJsonMode ? { ...base, response_format: { type: "json_object" } } : base;
    let res;
    try {
      res = await fetchImpl(url, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${model.api_key}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (e) {
      const why = e?.name === "TimeoutError" ? `${Math.round(timeoutMs / 1000)} 秒内没有响应` : e?.cause?.code || e?.message || String(e);
      throw new LlmError(`连接模型接口失败（${url}）：${String(why).slice(0, 200)}`, true);
    }
    const text = await res.text();
    if (!res.ok) {
      const retryable = res.status === 429 || res.status >= 500;
      throw new LlmError(`模型接口返回 ${res.status}：${text.slice(0, 300)}`, retryable, res.status);
    }
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new LlmError("模型接口返回的不是 JSON（接口地址是否少了 /v1？）", false);
    }
    const choice = data?.choices?.[0];
    const content = choice?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      if (choice?.finish_reason === "length") throw new LlmError("模型输出长度用完了还没给出答案（思考型模型会先消耗一部分长度）", true);
      throw new LlmError("模型没有返回内容", true);
    }
    return extractJson(content);
  };
  try {
    return await attempt(true);
  } catch (e) {
    // Some providers reject response_format; retry once without it.
    if (e?.status === 400 && /response_format|json_object|json mode/i.test(String(e.message))) return attempt(false);
    throw e;
  }
}

export function friendlyLlmError(e) {
  const s = e?.status;
  if (s === 401 || s === 403) return `API Key 无效或没有权限（${e.message.slice(0, 160)}）`;
  if (s === 404) return `接口地址或模型名不对（${e.message.slice(0, 160)}）`;
  return e?.message || String(e);
}
