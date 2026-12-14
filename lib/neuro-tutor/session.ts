import { prisma } from "@/lib/prisma";
import { TUTOR_INTRO } from "./persona";

export const MAX_TUTOR_MESSAGES = 30;
export const TUTOR_HISTORY_LIMIT = 12;

export interface TutorMessageDto {
  id: string;
  role: string;
  content: string;
  createdAt: string;
}

export interface TutorSessionDto {
  id: string;
  status: string;
  analysisDone: boolean;
  createdAt: string;
  messages: TutorMessageDto[];
}

function startOfUtcDay(date = new Date()): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

function serializeMessages(
  messages: Array<{
    id: string;
    role: string;
    content: string;
    createdAt: Date;
  }>,
): TutorMessageDto[] {
  return messages.map((message) => ({
    id: message.id,
    role: message.role,
    content: message.content,
    createdAt: message.createdAt.toISOString(),
  }));
}

export function serializeTutorSession(session: {
  id: string;
  status: string;
  analysisDone: boolean;
  createdAt: Date;
  messages: Array<{
    id: string;
    role: string;
    content: string;
    createdAt: Date;
  }>;
}): TutorSessionDto {
  return {
    id: session.id,
    status: session.status,
    analysisDone: session.analysisDone,
    createdAt: session.createdAt.toISOString(),
    messages: serializeMessages(session.messages),
  };
}

/**
 * One tutor session per UTC day. Re-opening the page returns the same session
 * and its full saved history.
 */
export async function getOrCreateTodayTutorSession(userId: string) {
  const today = startOfUtcDay();

  const existing = await prisma.tutorSession.findFirst({
    where: { userId, createdAt: { gte: today } },
    orderBy: { createdAt: "desc" },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });

  if (existing) return existing;

  return prisma.tutorSession.create({
    data: {
      userId,
      messages: {
        create: {
          role: "assistant",
          content: TUTOR_INTRO,
        },
      },
    },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });
}

export async function getTutorSessionWithMessages(sessionId: string) {
  return prisma.tutorSession.findUnique({
    where: { id: sessionId },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });
}
