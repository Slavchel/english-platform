import type { LearningEventSource } from "./recordEvent";

export interface ClientLearningEvent {
  source: LearningEventSource;
  topic?: string | null;
  skill?: string | null;
  isCorrect: boolean;
  userAnswer?: string | null;
  lessonId?: string | null;
  stepIndex?: number | null;
}

/**
 * Fire-and-forget analytics write. A failed request must never interrupt the
 * lesson or test flow.
 */
export function recordLearningEventClient(
  input: ClientLearningEvent,
): Promise<void> {
  return fetch("/api/learning/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  })
    .then(() => undefined)
    .catch((error) => {
      console.warn("[learning] Event was not recorded", error);
    });
}
