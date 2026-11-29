import { headers } from "next/headers";
import { NextResponse } from "next/server";

import { getMissingConsents, saveCurrentConsents, type ConsentType } from "@/lib/consent/service";
import { verifyConsentTicket } from "@/lib/consent/ticket";
import { summarizeUserAgent } from "@/lib/consent/user-agent";
import { prisma } from "@/lib/prisma";

function isConsentType(value: unknown): value is ConsentType {
  return value === "PRIVACY_POLICY" || value === "PERSONAL_DATA";
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");

  if (origin && host) {
    try {
      if (new URL(origin).host !== host) {
        return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
    }
  }

  let body: { ticket?: unknown; types?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const ticket = verifyConsentTicket(
    typeof body.ticket === "string" ? body.ticket : "",
  );
  if (!ticket) {
    return NextResponse.json(
      { error: "Ссылка подтверждения устарела. Войдите снова." },
      { status: 400 },
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: ticket.userId },
    select: { id: true, email: true },
  });
  if (!user?.email) {
    return NextResponse.json({ error: "Пользователь не найден" }, { status: 400 });
  }

  const missing = await getMissingConsents(user.id);
  const accepted = Array.isArray(body.types)
    ? body.types.filter(isConsentType)
    : [];
  const acceptedSet = new Set(accepted);

  if (missing.some((type) => !acceptedSet.has(type))) {
    return NextResponse.json(
      { error: "Подтвердите все недостающие согласия." },
      { status: 400 },
    );
  }

  if (missing.length > 0) {
    const requestHeaders = await headers();
    await saveCurrentConsents({
      userId: user.id,
      email: user.email,
      types: missing,
      userAgent: summarizeUserAgent(requestHeaders.get("user-agent")),
    });
  }

  return NextResponse.json({ ok: true, next: ticket.next });
}
