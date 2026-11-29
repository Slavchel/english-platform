import {
  PERSONAL_DATA_VERSION,
  PRIVACY_POLICY_VERSION,
} from "./constants";
import { clearConsentIntent, readConsentIntent, type ConsentStamp } from "./cookie";
import { saveConsentRecords, type ConsentType } from "./service";

type ConsentEntry = {
  type: ConsentType;
  stamp: ConsentStamp;
};

export async function commitPendingConsents(
  userId: string,
  email: string,
): Promise<void> {
  const intent = await readConsentIntent();
  if (!intent) return;

  if (
    intent.privacy.version !== PRIVACY_POLICY_VERSION ||
    intent.personalData.version !== PERSONAL_DATA_VERSION
  ) {
    await clearConsentIntent();
    return;
  }

  const entries: ConsentEntry[] = [
    { type: "PRIVACY_POLICY", stamp: intent.privacy },
    { type: "PERSONAL_DATA", stamp: intent.personalData },
  ];

  await saveConsentRecords({
    userId,
    email,
    userAgent: intent.userAgent,
    records: entries.map((entry) => ({
      type: entry.type,
      version: entry.stamp.version,
      occurredAt: new Date(entry.stamp.acceptedAt),
    })),
  });

  await clearConsentIntent();
}
