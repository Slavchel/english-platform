import { Agent } from "node:https";

import GigaChat from "gigachat";

import type {
  AiCompletion,
  AiGenerateOptions,
  AiMessage,
  AiProviderHealth,
} from "./types";

const DEFAULT_TIMEOUT_SECONDS = 75;
const DEFAULT_MAX_RETRIES = 3;
const RETRY_DELAYS_MS = [2_000, 4_000, 8_000] as const;

let client: GigaChat | null = null;
let queueTail: Promise<void> = Promise.resolve();

function timeoutSeconds(): number {
  const configured = Number(process.env.GIGACHAT_TIMEOUT);
  if (!Number.isFinite(configured) || configured <= 0) {
    return DEFAULT_TIMEOUT_SECONDS;
  }
  return Math.min(90, Math.max(60, configured));
}

function maxRetries(): number {
  const configured = Number(process.env.GIGACHAT_MAX_RETRIES);
  if (!Number.isFinite(configured) || configured < 0) {
    return DEFAULT_MAX_RETRIES;
  }
  return Math.min(3, Math.floor(configured));
}

function getClient(): GigaChat {
  const credentials = process.env.GIGACHAT_AUTH_KEY;
  if (!credentials) {
    throw new Error("GIGACHAT_AUTH_KEY is not configured");
  }

  if (!client) {
    client = new GigaChat({
      credentials,
      scope: process.env.GIGACHAT_SCOPE || "GIGACHAT_API_PERS",
      model: process.env.GIGACHAT_MODEL || "GigaChat-2-Max",
      timeout: timeoutSeconds(),
      // Sber's API uses its own certificate chain. This is the official SDK
      // example for Node.js; set GIGACHAT_TLS_STRICT=true to enforce default
      // verification once a trusted CA bundle is installed on the server.
      httpsAgent: new Agent({
        rejectUnauthorized: process.env.GIGACHAT_TLS_STRICT === "true",
      }),
    });
  }

  return client;
}

/**
 * All GigaChat requests are serialized through this promise chain. A failed
 * request settles the tail to a resolved promise, so it cannot poison the next
 * caller.
 */
function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queueTail.then(task, task);
  queueTail = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function errorStatus(error: unknown): number | undefined {
  if (!error || typeof error !== "object") return undefined;
  const record = error as {
    status?: unknown;
    statusCode?: unknown;
    response?: { status?: unknown };
  };
  const value = record.response?.status ?? record.status ?? record.statusCode;
  return typeof value === "number" ? value : undefined;
}

function isTimeoutError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const record = error as { code?: unknown; name?: unknown; message?: unknown };
  if (
    record.code === "ECONNABORTED" ||
    record.code === "ETIMEDOUT" ||
    record.name === "TimeoutError"
  ) {
    return true;
  }
  return (
    typeof record.message === "string" &&
    /timeout|timed out|time limit/i.test(record.message)
  );
}

function retryReason(error: unknown): string | null {
  if (isTimeoutError(error)) return "timeout";
  if (errorStatus(error) === 429) return "429";
  return null;
}

function errorMessage(error: unknown): string {
  if (!error || typeof error !== "object") return String(error);
  const record = error as {
    message?: unknown;
    code?: unknown;
    response?: { data?: unknown; status?: unknown };
  };
  const data = record.response?.data;
  if (typeof data === "string") return data.slice(0, 500);
  if (data && typeof data === "object") {
    try {
      return JSON.stringify(data).slice(0, 500);
    } catch {
      // fall through to the generic message
    }
  }
  const text = typeof record.message === "string" ? record.message : "";
  const code = typeof record.code === "string" ? record.code : "";
  return [code, text].filter(Boolean).join(": ").slice(0, 500) || "unknown error";
}

function abortError(): Error {
  const error = new Error("AI request aborted");
  error.name = "AbortError";
  return error;
}

async function callGigaChat(
  messages: AiMessage[],
  options: AiGenerateOptions,
): Promise<AiCompletion> {
  if (options.signal?.aborted) throw abortError();

  const completion = await enqueue(() =>
    getClient().chat({
      messages: messages.map((message) => ({
        role: message.role,
        content: message.content,
      })),
      temperature: options.temperature,
      ...(typeof options.maxTokens === "number"
        ? { max_tokens: options.maxTokens }
        : {}),
    }),
  );

  return {
    content: completion.choices[0]?.message?.content?.trim() ?? "",
    finishReason: completion.choices[0]?.finish_reason ?? null,
    provider: "gigachat",
  };
}

export async function generateGigaChat(
  messages: AiMessage[],
  options: AiGenerateOptions = {},
): Promise<AiCompletion> {
  const retries = maxRetries();
  const attempts = retries + 1;
  let lastError: unknown;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    if (options.signal?.aborted) throw abortError();

    try {
      return await callGigaChat(messages, options);
    } catch (error) {
      lastError = error;
      const reason = retryReason(error);
      const canRetry = Boolean(reason) && attempt < attempts;

      if (!canRetry) {
        console.warn(
          `[ai:gigachat] attempt ${attempt}/${attempts} failed (${reason ?? `status ${errorStatus(error) ?? "unknown"}`}); fallback to DeepSeek`,
          errorMessage(error),
        );
        break;
      }

      const delay = RETRY_DELAYS_MS[Math.min(attempt - 1, RETRY_DELAYS_MS.length - 1)];
      console.warn(
        `[ai:gigachat] attempt ${attempt}/${attempts} failed (${reason}); retry ${attempt}/${retries} in ${delay}ms`,
        errorMessage(error),
      );
      await sleep(delay);
    }
  }

  throw lastError;
}

export async function checkGigaChatHealth(): Promise<AiProviderHealth> {
  try {
    await enqueue(() => getClient().getModels());
    return { ok: true, provider: "gigachat" };
  } catch (error) {
    return {
      ok: false,
      provider: "gigachat",
      error: errorMessage(error),
    };
  }
}
