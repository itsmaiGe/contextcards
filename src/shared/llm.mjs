// OpenAI-compatible Chat Completions client that expects a JSON object reply.

import { redact } from "./redact.mjs";

export class LlmError extends Error {
  constructor(message, retryable, status) {
    super(message);
    this.retryable = retryable;
    this.status = status;
  }
}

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
  if (!model?.api_key) throw new LlmError("还没有填写 API Key（在电脑上运行 ctx model 填写）", false);
  const url = `${String(model.base_url).replace(/\/+$/, "")}/chat/completions`;
  const base = {
    model: model.name,
    temperature: 0.1,
    max_tokens: maxTokens,
    messages: [
      { role: "system", content: redact(system) },
      { role: "user", content: redact(user) },
    ],
  };
  const attempt = async (withJsonMode) => {
    const body = withJsonMode ? { ...base, response_format: { type: "json_object" } } : base;
    let res;
    try {
      res = await fetchImpl(url, {
        method: "POST",
        redirect: "error",
        headers: { "content-type": "application/json", authorization: `Bearer ${model.api_key}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (e) {
      throw new LlmError(e?.name === "TimeoutError" ? "模型请求超时" : "连接模型接口失败，请检查地址与网络", true);
    }
    const text = await res.text();
    if (!res.ok) {
      const retryable = res.status === 429 || res.status >= 500;
      const format = res.status === 400 && /response_format|json_object|json mode/i.test(text);
      throw new LlmError("模型接口返回 " + res.status + (format ? "：不支持 response_format" : ""), retryable, res.status);
    }
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new LlmError("模型接口返回的不是 JSON（接口地址是否少了 /v1？）", false);
    }
    const choice = data?.choices?.[0];
    if (choice?.finish_reason === "length") throw new LlmError("模型输出不完整", true);
    const content = choice?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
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

export function checkTest(reply) {
  if (reply?.ok !== true) throw new LlmError("模型未按要求返回测试成功标记", false);
}
