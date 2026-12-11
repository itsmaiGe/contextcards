import type { Settings } from "./settings.ts";

export class LlmError extends Error {
  constructor(message: string, readonly retryable: boolean) {
    super(message);
  }
}

interface ChatOptions {
  timeoutMs?: number;
  maxTokens?: number;
}

/** Extract the first JSON object from a model reply (tolerates code fences and prose). */
export function extractJson(text: string): unknown {
  const t = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  try {
    return JSON.parse(t);
  } catch {
    /* fall through */
  }
  const start = t.indexOf("{");
  const end = t.lastIndexOf("}");
  if (start >= 0 && end > start) {
    try {
      return JSON.parse(t.slice(start, end + 1));
    } catch {
      /* fall through */
    }
  }
  throw new LlmError("模型返回的内容不是有效的 JSON", true);
}

/** Call an OpenAI-compatible Chat Completions endpoint and parse a JSON object reply. */
export async function chatJson(s: Settings, system: string, user: string, opts: ChatOptions = {}): Promise<any> {
  if (!s.llm_api_key) throw new LlmError(s.llm_api_key_broken ? "API Key 无法解密（管理口令可能改过），请在设置里重新填写" : "还没有填写 API Key", false);
  const url = `${s.llm_base_url.replace(/\/+$/, "")}/chat/completions`;
  const base = {
    model: s.llm_model,
    temperature: 0.1,
    max_tokens: opts.maxTokens ?? 4096,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  };
  const attempt = async (withJsonMode: boolean) => {
    const body = withJsonMode ? { ...base, response_format: { type: "json_object" } } : base;
    let res: Response;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${s.llm_api_key}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(opts.timeoutMs ?? 120_000),
      });
    } catch (e) {
      throw new LlmError(`连接模型接口失败：${String((e as Error)?.message || e).slice(0, 200)}`, true);
    }
    const text = await res.text();
    if (!res.ok) {
      const retryable = res.status === 429 || res.status >= 500;
      const err = new LlmError(`模型接口返回 ${res.status}：${text.slice(0, 300)}`, retryable);
      (err as any).status = res.status;
      throw err;
    }
    let data: any;
    try {
      data = JSON.parse(text);
    } catch {
      throw new LlmError("模型接口返回的不是 JSON", true);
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
    if ((e as any)?.status === 400 && /response_format|json_object|json mode/i.test(String((e as Error).message))) {
      return attempt(false);
    }
    throw e;
  }
}
