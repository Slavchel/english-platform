export type AiMessageRole = "system" | "user" | "assistant";

export interface AiMessage {
  role: AiMessageRole;
  content: string;
}

export interface AiGenerateOptions {
  temperature?: number;
  maxTokens?: number;
  json?: boolean;
  thinkingDisabled?: boolean;
  signal?: AbortSignal;
}

export interface AiCompletion {
  content: string;
  finishReason: string | null;
  provider: "gigachat" | "deepseek";
}

export interface AiProviderHealth {
  ok: boolean;
  provider: "gigachat" | "deepseek";
  error?: string;
}
