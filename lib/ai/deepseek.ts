import OpenAI from "openai";

import type {
  AiCompletion,
  AiGenerateOptions,
  AiMessage,
  AiProviderHealth,
} from "./types";

const DEEPSEEK_BASE_URL = "https://api.deepseek.com";
const DEEPSEEK_MODEL = process.env.DEEPSEEK_MODEL || "deepseek-flash";
const DEEPSEEK_TIMEOUT_MS = 75_000;

let client: OpenAI | null = null;

function getClient(): OpenAI {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    throw new Error("DEEPSEEK_API_KEY is not configured");
  }

  if (!client) {
    client = new OpenAI({
      apiKey,
      baseURL: DEEPSEEK_BASE_URL,
      timeout: DEEPSEEK_TIMEOUT_MS,
      maxRetries: 0,
    });
  }

  return client;
}

export async function generateDeepSeek(
  messages: AiMessage[],
  options: AiGenerateOptions = {},
): Promise<AiCompletion> {
  const openai = getClient();
  const payload = {
    model: DEEPSEEK_MODEL,
    messages,
    temperature: options.temperature,
    ...(typeof options.maxTokens === "number"
      ? { max_tokens: options.maxTokens }
      : {}),
    ...(options.json
      ? { response_format: { type: "json_object" as const } }
      : {}),
    ...(options.thinkingDisabled
      ? { thinking: { type: "disabled" as const } }
      : {}),
  } as unknown as Parameters<typeof openai.chat.completions.create>[0];

  const completion = (await openai.chat.completions.create(payload, {
    signal: options.signal,
  })) as {
    choices: Array<{
      finish_reason?: string | null;
      message?: { content?: string | null };
    }>;
  };

  return {
    content: completion.choices[0]?.message?.content?.trim() ?? "",
    finishReason: completion.choices[0]?.finish_reason ?? null,
    provider: "deepseek",
  };
}

export async function checkDeepSeekHealth(): Promise<AiProviderHealth> {
  try {
    const openai = getClient();
    await openai.models.list({
      signal: AbortSignal.timeout(15_000),
    });
    return { ok: true, provider: "deepseek" };
  } catch (error) {
    const detail =
      error && typeof error === "object" && "message" in error
        ? String((error as { message?: unknown }).message)
        : String(error);
    return {
      ok: false,
      provider: "deepseek",
      error: detail.slice(0, 500),
    };
  }
}
