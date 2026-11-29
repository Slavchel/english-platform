import { createHmac, timingSafeEqual } from "node:crypto";

const TICKET_TTL_MS = 10 * 60 * 1000;

export type ConsentTicket = {
  userId: string;
  next: string;
  expiresAt: number;
};

function getSecret(): string {
  const secret =
    process.env.CONSENT_HMAC_SECRET?.trim() ||
    process.env.AUTH_SECRET?.trim();

  if (!secret) {
    throw new Error("Consent ticket secret is not configured");
  }

  return secret;
}

function sign(value: string): string {
  return createHmac("sha256", getSecret()).update(value).digest("base64url");
}

function safeNext(value: unknown): string {
  if (
    typeof value === "string" &&
    value.startsWith("/") &&
    !value.startsWith("//")
  ) {
    return value;
  }

  return "/account";
}

export function createConsentTicket(
  userId: string,
  next = "/account",
): string {
  const payload: ConsentTicket = {
    userId,
    next: safeNext(next),
    expiresAt: Date.now() + TICKET_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );

  return `${encoded}.${sign(encoded)}`;
}

export function verifyConsentTicket(value: string): ConsentTicket | null {
  const [encoded, signature] = value.split(".");
  if (!encoded || !signature) return null;

  try {
    const expected = sign(encoded);
    const actualBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expected);
    if (actualBuffer.length !== expectedBuffer.length) return null;
    if (!timingSafeEqual(actualBuffer, expectedBuffer)) return null;

    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as Partial<ConsentTicket>;

    if (typeof parsed.userId !== "string" || !parsed.userId) return null;
    if (typeof parsed.expiresAt !== "number" || parsed.expiresAt < Date.now()) {
      return null;
    }

    return {
      userId: parsed.userId,
      next: safeNext(parsed.next),
      expiresAt: parsed.expiresAt,
    };
  } catch {
    return null;
  }
}
