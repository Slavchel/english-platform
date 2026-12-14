import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  recordLearningEvent,
  type LearningEventSource,
} from "@/lib/learning/recordEvent";

const SOURCES: readonly LearningEventSource[] = [
  "cefr_test",
  "speaking",
  "lesson",
  "school_test",
];

function isSource(value: unknown): value is LearningEventSource {
  return typeof value === "string" && SOURCES.includes(value as LearningEventSource);
}

export async function POST(request: Request): Promise<Response> {
  const session = await auth();
  const email = session?.user?.email;
  if (!email) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    const raw = await request.json();
    if (!raw || typeof raw !== "object") throw new Error("invalid");
    body = raw as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!isSource(body.source) || typeof body.isCorrect !== "boolean") {
    return Response.json(
      { error: "source and isCorrect are required" },
      { status: 400 },
    );
  }

  try {
    await recordLearningEvent({
      userId: user.id,
      source: body.source,
      topic: typeof body.topic === "string" ? body.topic : null,
      skill: typeof body.skill === "string" ? body.skill : null,
      isCorrect: body.isCorrect,
      userAnswer: typeof body.userAnswer === "string" ? body.userAnswer : null,
      lessonId: typeof body.lessonId === "string" ? body.lessonId : null,
      stepIndex: typeof body.stepIndex === "number" ? body.stepIndex : null,
    });
    return Response.json({ ok: true });
  } catch (error) {
    console.error("[learning] Failed to record event", error);
    return Response.json({ error: "Failed to record event" }, { status: 500 });
  }
}
