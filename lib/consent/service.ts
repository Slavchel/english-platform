import { prisma } from "@/lib/prisma";
import {
  addConsentRetentionYears,
  PERSONAL_DATA_VERSION,
  PRIVACY_POLICY_VERSION,
} from "./constants";
import { buildSubjectRef } from "./subject-ref";

export type ConsentType = "PRIVACY_POLICY" | "PERSONAL_DATA";

export type ConsentDefinition = {
  type: ConsentType;
  version: string;
  label: string;
  href: string;
};

export const CONSENT_DEFINITIONS: ConsentDefinition[] = [
  {
    type: "PRIVACY_POLICY",
    version: PRIVACY_POLICY_VERSION,
    label: "Я ознакомлен(а) с Политикой конфиденциальности",
    href: "/privacy",
  },
  {
    type: "PERSONAL_DATA",
    version: PERSONAL_DATA_VERSION,
    label: "Я даю отдельное согласие на обработку персональных данных",
    href: "/personal-data",
  },
];

export function consentDefinition(type: ConsentType): ConsentDefinition {
  const definition = CONSENT_DEFINITIONS.find((item) => item.type === type);
  if (!definition) throw new Error(`Unknown consent type: ${type}`);
  return definition;
}

export async function getMissingConsents(
  userId: string,
): Promise<ConsentType[]> {
  const missing: ConsentType[] = [];

  for (const definition of CONSENT_DEFINITIONS) {
    const latest = await prisma.userConsent.findFirst({
      where: { userId, type: definition.type },
      orderBy: { occurredAt: "desc" },
      select: { action: true, documentVersion: true },
    });

    if (
      !latest ||
      latest.action !== "GRANTED" ||
      latest.documentVersion !== definition.version
    ) {
      missing.push(definition.type);
    }
  }

  return missing;
}

export async function saveConsentRecords({
  userId,
  email,
  records,
  userAgent,
}: {
  userId: string;
  email: string;
  records: Array<{
    type: ConsentType;
    version: string;
    occurredAt: Date;
  }>;
  userAgent: string;
}): Promise<void> {
  if (records.length === 0) return;

  const reference = buildSubjectRef(email);

  await prisma.$transaction(async (tx) => {
    for (const record of records) {
      const latest = await tx.userConsent.findFirst({
        where: { userId, type: record.type },
        orderBy: { occurredAt: "desc" },
      });

      if (
        latest?.action === "GRANTED" &&
        latest.documentVersion === record.version
      ) {
        continue;
      }

      await tx.userConsent.create({
        data: {
          userId,
          type: record.type,
          documentVersion: record.version,
          action: "GRANTED",
          occurredAt: record.occurredAt,
          retainUntil: addConsentRetentionYears(record.occurredAt),
          userAgent: userAgent.slice(0, 255),
          subjectRef: reference,
          // IP is intentionally not stored unless a documented need exists.
          ipAddress: null,
        },
      });
    }
  });
}

export async function saveCurrentConsents({
  userId,
  email,
  types,
  userAgent,
  occurredAt = new Date(),
}: {
  userId: string;
  email: string;
  types: ConsentType[];
  userAgent: string;
  occurredAt?: Date;
}): Promise<void> {
  await saveConsentRecords({
    userId,
    email,
    userAgent,
    records: types.map((type) => ({
      type,
      version: consentDefinition(type).version,
      occurredAt,
    })),
  });
}
