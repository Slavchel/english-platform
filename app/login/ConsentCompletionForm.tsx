"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useState, type FormEvent } from "react";

type MissingConsent = {
  type: "PRIVACY_POLICY" | "PERSONAL_DATA";
  label: string;
  href: string;
};

export default function ConsentCompletionForm({
  ticket,
  next,
  missing,
}: {
  ticket: string;
  next: string;
  missing: MissingConsent[];
}) {
  const router = useRouter();
  const [accepted, setAccepted] = useState<Record<string, boolean>>({});
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const allAccepted = missing.every((item) => accepted[item.type]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!allAccepted || pending) return;

    setPending(true);
    setError(null);

    try {
      const response = await fetch("/api/consent/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticket,
          types: missing.map((item) => item.type),
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { error?: string }
        | null;

      if (!response.ok) {
        setError(payload?.error || "Не удалось сохранить согласия.");
        return;
      }

      const result = await signIn("consent", {
        ticket,
        redirect: false,
      });

      if (result?.error) {
        setError("Не удалось завершить вход. Попробуйте войти снова.");
        return;
      }

      router.replace(next);
      router.refresh();
    } catch {
      setError("Не удалось завершить вход. Попробуйте ещё раз.");
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit} className="auth-form">
      <div className="auth-consents">
        {missing.map((item) => (
          <label className="auth-consent" key={item.type}>
            <input
              type="checkbox"
              checked={Boolean(accepted[item.type])}
              onChange={(event) =>
                setAccepted((current) => ({
                  ...current,
                  [item.type]: event.target.checked,
                }))
              }
              disabled={pending}
            />
            <span className="auth-consent__check" aria-hidden="true" />
            <span>
              {item.label}{" "}
              <Link href={item.href}>Открыть документ</Link>
            </span>
          </label>
        ))}
      </div>

      {error ? (
        <p className="auth-message auth-message--error" role="alert">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        className="button button--primary auth-email-submit"
        disabled={!allAccepted || pending}
      >
        {pending ? "Сохраняем и входим…" : "Подтвердить и войти"}
      </button>
    </form>
  );
}
