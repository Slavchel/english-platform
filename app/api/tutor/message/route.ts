import { generateAI, type AiMessage } from "@/lib/ai";
import { prisma } from "@/lib/prisma";
import {
  buildLearnerProfile,
  type LearnerProfile,
} from "@/lib/neuro-tutor/buildLearnerProfile";
import { getTutorAdminUser } from "@/lib/neuro-tutor/access";
import {
  isExplicitAnalysisRequest,
  isShortAnalysisConsent,
} from "@/lib/neuro-tutor/intent";
import {
  buildTutorSystemPrompt,
  TUTOR_NO_DATA,
} from "@/lib/neuro-tutor/persona";
import {
  getTutorSessionWithMessages,
  MAX_TUTOR_MESSAGES,
  serializeTutorSession,
  TUTOR_HISTORY_LIMIT,
} from "@/lib/neuro-tutor/session";

const MAX_USER_MESSAGE_LENGTH = 1200;

function isProfileEmpty(profile: LearnerProfile): boolean {
  return (
    !profile.cefrLevel &&
    !profile.cefrTest &&
    profile.weakTopics.length === 0 &&
    profile.recentErrors.length === 0
  );
}

function fallbackReply(
  profile: LearnerProfile | null,
  mode: "chat" | "analysis",
): string {
  const top = profile?.weakTopics.slice(0, 3) ?? [];
  const topics = top
    .map(
      (item, index) =>
        `${index + 1}. ${item.topic} (${Math.round(item.accuracy * 100)}% верных)`,
    )
    .join("\n");

  if (!profile || isProfileEmpty(profile)) {
    return mode === "analysis"
      ? TUTOR_NO_DATA
      : "Сейчас я не могу ответить через AI. Пока у меня мало данных о твоём прогрессе — предлагаю пройти CEFR-тест или короткий интерактивный урок.";
  }

  return [
    "Сейчас AI временно недоступен, поэтому отвечу по данным из твоего профиля.",
    profile.cefrLevel ? `Текущий уровень: ${profile.cefrLevel}.` : "",
    topics ? `Темы, где пока проседает больше всего:\n${topics}` : "",
    "Начни с одной темы из списка: короткий урок, затем небольшое упражнение на закрепление.",
  ]
    .filter(Boolean)
    .join("\n\n");
}

function normalizeHistory(
  messages: Array<{ role: string; content: string }>,
  userText: string,
): AiMessage[] {
  return [...messages, { role: "user", content: userText }]
    .slice(-TUTOR_HISTORY_LIMIT)
    .map((message) => ({
      role: message.role === "assistant" ? "assistant" : "user",
      content: message.content,
    }));
}

export async function POST(request: Request): Promise<Response> {
  const admin = await getTutorAdminUser();
  if (!admin) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: { sessionId?: unknown; content?: unknown; action?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: "Некорректный запрос." }, { status: 400 });
  }

  const sessionId =
    typeof body.sessionId === "string" ? body.sessionId.trim() : "";
  const content =
    typeof body.content === "string"
      ? body.content.trim().slice(0, MAX_USER_MESSAGE_LENGTH)
      : "";

  if (!sessionId || !content) {
    return Response.json(
      { error: "Нужны sessionId и текст сообщения." },
      { status: 400 },
    );
  }

  const session = await getTutorSessionWithMessages(sessionId);
  if (!session || session.userId !== admin.id) {
    return Response.json({ error: "Сессия не найдена." }, { status: 404 });
  }

  if (session.status === "closed") {
    return Response.json(
      { error: "Сессия уже закрыта. Новая сессия будет доступна завтра." },
      { status: 409 },
    );
  }

  if (session.messages.length + 2 > MAX_TUTOR_MESSAGES) {
    const closed = await prisma.tutorSession.update({
      where: { id: session.id },
      data: { status: "closed" },
      include: { messages: { orderBy: { createdAt: "asc" } } },
    });
    return Response.json(
      {
        error: "Лимит сообщений в сессии исчерпан. Новая сессия будет доступна завтра.",
        session: serializeTutorSession(closed),
      },
      { status: 409 },
    );
  }

  const userMessage = await prisma.tutorMessage.create({
    data: { sessionId: session.id, role: "user", content },
  });

  const forceAnalysis = body.action === "analyze";
  const analysisRequested =
    forceAnalysis ||
    isExplicitAnalysisRequest(content) ||
    (!session.analysisDone && isShortAnalysisConsent(content));
  let analysisDone = session.analysisDone;
  let assistantText = "";
  let profile: LearnerProfile | null = null;

  if (analysisRequested) {
    profile = await buildLearnerProfile(admin.id);
    if (isProfileEmpty(profile)) {
      assistantText = TUTOR_NO_DATA;
    } else {
      try {
        const completion = await generateAI(
          [
            {
              role: "system",
              content: buildTutorSystemPrompt(profile, "analysis"),
            },
            ...normalizeHistory(session.messages, content),
          ],
          { temperature: 0.3, maxTokens: 1400 },
        );
        assistantText =
          completion.content ||
          fallbackReply(profile, "analysis");
        analysisDone = true;
      } catch (error) {
        console.error("[tutor] Analysis AI failed", error);
        assistantText = fallbackReply(profile, "analysis");
        analysisDone = true;
      }
    }
  } else {
    const contextProfile = session.analysisDone
      ? await buildLearnerProfile(admin.id)
      : null;
    try {
      const completion = await generateAI(
        [
          {
            role: "system",
            content: buildTutorSystemPrompt(contextProfile, "chat"),
          },
          ...normalizeHistory(session.messages, content),
        ],
        { temperature: 0.5, maxTokens: 900 },
      );
      assistantText =
        completion.content ||
        fallbackReply(contextProfile, "chat");
    } catch (error) {
      console.error("[tutor] Chat AI failed", error);
      const fallbackProfile =
        contextProfile ?? (await buildLearnerProfile(admin.id));
      assistantText = fallbackReply(fallbackProfile, "chat");
    }
  }

  await prisma.tutorMessage.create({
    data: {
      sessionId: session.id,
      role: "assistant",
      content: assistantText,
    },
  });

  const nextCount = session.messages.length + 2;
  const updated = await prisma.tutorSession.update({
    where: { id: session.id },
    data: {
      analysisDone,
      status: nextCount >= MAX_TUTOR_MESSAGES ? "closed" : "active",
    },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });

  return Response.json({
    session: serializeTutorSession(updated),
    userMessage: {
      id: userMessage.id,
      role: userMessage.role,
      content: userMessage.content,
      createdAt: userMessage.createdAt.toISOString(),
    },
  });
}
