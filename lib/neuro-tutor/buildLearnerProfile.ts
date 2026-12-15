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

export interface CefrTestMistake {
  topic: string;
  skill: string;
  question: string;
  selectedAnswer: string;
  correctAnswer: string;
  explanation: string | null;
  createdAt: string;
}

export interface CefrTestSummary {
  level: string | null;
  status: string;
  score: number;
  correct: number;
  answered: number;
  total: number;
  completed: boolean;
  createdAt: string;
  mistakes: CefrTestMistake[];
}

export interface LearnerProfile {
  cefrLevel: string | null;
  cefrTest: CefrTestSummary | null;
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
      },
      orderBy: { createdAt: "desc" },
      select: {
        level: true,
        status: true,
        score: true,
        correct: true,
        answered: true,
        total: true,
        completed: true,
        createdAt: true,
        mistakes: {
          orderBy: { createdAt: "desc" },
          take: 10,
          select: {
            topic: true,
            skill: true,
            question: true,
            selectedAnswer: true,
            correctAnswer: true,
            explanation: true,
            createdAt: true,
          },
        },
      },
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
    cefrTest: latestTest
      ? {
          level: latestTest.level,
          status: latestTest.status,
          score: latestTest.score,
          correct: latestTest.correct,
          answered: latestTest.answered,
          total: latestTest.total,
          completed: latestTest.completed,
          createdAt: latestTest.createdAt.toISOString(),
          mistakes: latestTest.mistakes.map((mistake) => ({
            ...mistake,
            createdAt: mistake.createdAt.toISOString(),
          })),
        }
      : null,
    weakTopics,
    recentErrors,
  };
}
