import {
  checkDeepSeekHealth,
  generateDeepSeek,
} from "./deepseek";
import {
  checkGigaChatHealth,
  generateGigaChat,
} from "./gigachat";
import type {
  AiCompletion,
  AiGenerateOptions,
  AiMessage,
  AiProviderHealth,
} from "./types";

export type {
  AiCompletion,
  AiGenerateOptions,
  AiMessage,
  AiProviderHealth,
};

function isConfigured(provider: "gigachat" | "deepseek"): boolean {
  return provider === "gigachat"
    ? Boolean(process.env.GIGACHAT_AUTH_KEY)
    : Boolean(process.env.DEEPSEEK_API_KEY);
}

export function hasConfiguredAiProvider(): boolean {
  return isConfigured("gigachat") || isConfigured("deepseek");
}

function errorDetail(error: unknown): string {
  if (!error || typeof error !== "object") return String(error);
  const record = error as {
    message?: unknown;
    status?: unknown;
    response?: { data?: unknown };
  };
  const data = record.response?.data;
  const dataText =
    typeof data === "string"
      ? data
      : data && typeof data === "object"
        ? JSON.stringify(data)
        : "";
  return [
    typeof record.status === "number" ? `status ${record.status}` : "",
    typeof record.message === "string" ? record.message : "",
    dataText,
  ]
    .filter(Boolean)
    .join(": ")
    .slice(0, 500);
}

/**
 * Primary provider is GigaChat. DeepSeek is only called when GigaChat fails
 * after its queue/retry rules or is not configured.
 */
export async function generateAI(
  messages: AiMessage[],
  options: AiGenerateOptions = {},
): Promise<AiCompletion> {
  try {
    return await generateGigaChat(messages, options);
  } catch (primaryError) {
    console.warn(
      "[ai] GigaChat unavailable; falling back to DeepSeek",
      errorDetail(primaryError),
    );
  }

  return generateDeepSeek(messages, options);
}

export async function checkAiHealth(): Promise<{
  primary: "gigachat";
  fallback: "deepseek";
  status: "ok" | "degraded" | "unavailable";
  providers: {
    gigachat: AiProviderHealth;
    deepseek: AiProviderHealth;
  };
}> {
  const [gigachat, deepseek] = await Promise.all([
    checkGigaChatHealth(),
    checkDeepSeekHealth(),
  ]);

  const status =
    gigachat.ok && deepseek.ok
      ? "ok"
      : gigachat.ok || deepseek.ok
        ? "degraded"
        : "unavailable";

  return {
    primary: "gigachat",
    fallback: "deepseek",
    status,
    providers: { gigachat, deepseek },
  };
}
