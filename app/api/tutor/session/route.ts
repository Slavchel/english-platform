import { getTutorAdminUser } from "@/lib/neuro-tutor/access";
import {
  getOrCreateTodayTutorSession,
  serializeTutorSession,
} from "@/lib/neuro-tutor/session";

export async function POST(): Promise<Response> {
  const admin = await getTutorAdminUser();
  if (!admin) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const session = await getOrCreateTodayTutorSession(admin.id);
    return Response.json({ session: serializeTutorSession(session) });
  } catch (error) {
    console.error("[tutor] Failed to open session", error);
    return Response.json(
      { error: "Не удалось открыть чат с репетитором." },
      { status: 500 },
    );
  }
}
