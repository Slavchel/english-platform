import { connection } from "next/server";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { buildLearnerProfile } from "@/lib/neuro-tutor/buildLearnerProfile";

export async function GET(): Promise<Response> {
  await connection();

  if (process.env.NODE_ENV === "production") {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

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

  return Response.json(await buildLearnerProfile(user.id));
}
