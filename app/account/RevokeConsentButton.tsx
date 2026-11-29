"use client";

import { signOut } from "next-auth/react";
import { useState } from "react";

export default function RevokeConsentButton() {
  const [pending, setPending] = useState(false);

  const revoke = async () => {
    if (pending) return;
    if (
      !window.confirm(
        "Отозвать согласие на обработку персональных данных? Сессия будет завершена, а для нового входа потребуется снова подтвердить согласия.",
      )
    ) {
      return;
    }
    setPending(true);

    try {
      const response = await fetch("/api/consent/revoke", {
        method: "POST",
      });

      if (response.ok) {
        await signOut({ redirect: false });
        window.location.assign("/login");
      }
    } finally {
      setPending(false);
    }
  };

  return (
    <button
      type="button"
      className="account-profile__revoke"
      onClick={() => void revoke()}
      disabled={pending}
    >
      {pending ? "Отзываем…" : "Отозвать согласие на обработку ПД"}
    </button>
  );
}
