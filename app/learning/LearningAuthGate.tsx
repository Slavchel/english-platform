"use client";

import { useEffect, useState } from "react";

import AuthGateModal from "@/app/components/AuthGateModal";

export default function LearningAuthGate({
  isAuthenticated,
}: {
  isAuthenticated: boolean;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (isAuthenticated) return;

    const onClick = (event: MouseEvent) => {
      if (
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        event.button !== 0
      ) {
        return;
      }

      const target = event.target as Element | null;
      const anchor = target?.closest("a");
      if (!anchor) return;

      const url = new URL(anchor.href, window.location.origin);
      if (
        !url.pathname.startsWith("/lesson/") &&
        !url.pathname.startsWith("/courses/")
      ) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      setOpen(true);
    };

    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [isAuthenticated]);

  return (
    <AuthGateModal
      open={open}
      onClose={() => setOpen(false)}
      titleId="learning-auth-title"
      kicker="Доступ к обучению"
      description="Чтобы открыть урок или программу, нужен аккаунт. После входа вы вернётесь на страницу обучения."
      loginHref={`/login?callbackUrl=${encodeURIComponent("/learning")}`}
    />
  );
}
