import { prisma } from "@/lib/prisma";

const MAX_RECENT_ERRORS = 30;
// Conservative 3 characters per token for Russian/English mixed text.
const MAX_SERIALIZED_ERROR_CHARS = 5000 * 3;

export interface WeakTopic {
  topic: string;
  skill: string;
  correct: number;
  total: number;
  accuracy: number;
}

export interface ProfileError {
  id: string;
  source: string;
  topic: string;
  skill: string;
  userAnswer: string | null;
  lessonId: string | null;
  stepIndex: number | null;
  createdAt: string;
}

export interface LearnerProfile {
  cefrLevel: string | null;
  weakTopics: WeakTopic[];
  recentErrors: ProfileError[];
}

export async function buildLearnerProfile(
  userId: string,
): Promise<LearnerProfile> {
  const [latestTest, mastery, errors] = await Promise.all([
    prisma.testResult.findFirst({
      where: {
        userId,
        completed: true,
        level: { not: null },
      },
      orderBy: { createdAt: "desc" },
      select: { level: true },
    }),
    prisma.topicMastery.findMany({
      where: { userId, total: { gte: 3 } },
      select: {
        topic: true,
        skill: true,
        correct: true,
        total: true,
      },
    }),
    prisma.learningEvent.findMany({
      where: { userId, isCorrect: false },
      orderBy: { createdAt: "desc" },
      take: MAX_RECENT_ERRORS,
      select: {
        id: true,
        source: true,
        topic: true,
        skill: true,
        userAnswer: true,
        lessonId: true,
        stepIndex: true,
        createdAt: true,
      },
    }),
  ]);

  const weakTopics = mastery
    .map((item) => ({
      ...item,
      accuracy: item.total > 0 ? item.correct / item.total : 0,
    }))
    .filter((item) => item.accuracy < 0.6)
    .sort(
      (left, right) =>
        left.accuracy - right.accuracy ||
        right.total - left.total ||
        left.topic.localeCompare(right.topic),
    )
    .slice(0, 5);

  const recentErrors: ProfileError[] = [];
  for (const event of errors) {
    const candidate: ProfileError = {
      ...event,
      createdAt: event.createdAt.toISOString(),
    };
    const next = [...recentErrors, candidate];
    if (JSON.stringify(next).length > MAX_SERIALIZED_ERROR_CHARS) {
      break;
    }
    recentErrors.push(candidate);
  }

  return {
    cefrLevel: latestTest?.level ?? null,
    weakTopics,
    recentErrors,
  };
}
