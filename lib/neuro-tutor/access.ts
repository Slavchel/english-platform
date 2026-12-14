import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export interface TutorAdminUser {
  id: string;
  email: string;
}

export async function getTutorAdminUser(): Promise<TutorAdminUser | null> {
  const session = await auth();
  const email = session?.user?.email;
  if (!email || !session?.user?.isAdmin) return null;

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true },
  });
  if (!user) return null;

  return { id: user.id, email: user.email };
}
