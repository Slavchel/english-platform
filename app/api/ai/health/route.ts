import { connection } from "next/server";

import { checkAiHealth } from "@/lib/ai";

export async function GET(): Promise<Response> {
  await connection();
  const health = await checkAiHealth();

  return Response.json(
    {
      ...health,
      checkedAt: new Date().toISOString(),
    },
    {
      status: health.status === "unavailable" ? 503 : 200,
    },
  );
}
