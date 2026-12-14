import { prisma } from "@/lib/prisma";

export type LearningEventSource =
  | "cefr_test"
  | "speaking"
  | "lesson"
  | "school_test";

export interface RecordLearningEventInput {
  userId: string;
  source: LearningEventSource;
  topic?: string | null;
  skill?: string | null;
  isCorrect: boolean;
  userAnswer?: string | null;
  lessonId?: string | null;
  stepIndex?: number | null;
}

function normalizeLabel(value: string | null | undefined, fallback = "general") {
  const normalized = value?.trim();
  return normalized ? normalized.slice(0, 160) : fallback;
}

/**
 * Persists one answer/event and updates the per-topic mastery counters in one
 * transaction. The caller must not let this function break a user flow.
 */
export async function recordLearningEvent(
  input: RecordLearningEventInput,
): Promise<void> {
  const topic = normalizeLabel(input.topic);
  const skill = normalizeLabel(input.skill);
  const correctIncrement = input.isCorrect ? 1 : 0;

  await prisma.$transaction(async (tx) => {
    await tx.learningEvent.create({
      data: {
        userId: input.userId,
        source: input.source,
        topic,
        skill,
        isCorrect: input.isCorrect,
        userAnswer: input.userAnswer?.trim().slice(0, 2000) || null,
        lessonId: input.lessonId?.trim().slice(0, 160) || null,
        stepIndex:
          typeof input.stepIndex === "number" &&
          Number.isFinite(input.stepIndex)
            ? Math.max(0, Math.floor(input.stepIndex))
            : null,
      },
    });

    await tx.topicMastery.upsert({
      where: {
        userId_topic_skill: {
          userId: input.userId,
          topic,
          skill,
        },
      },
      create: {
        userId: input.userId,
        topic,
        skill,
        correct: correctIncrement,
        total: 1,
      },
      update: {
        correct: { increment: correctIncrement },
        total: { increment: 1 },
      },
    });
  });
}
