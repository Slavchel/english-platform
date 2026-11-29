"use client";

import Link from "next/link";

export default function AuthGateModal({
  open,
  onClose,
  titleId,
  kicker = "NeoLeng · доступ",
  description,
  loginHref,
}: {
  open: boolean;
  onClose: () => void;
  titleId: string;
  kicker?: string;
  description: string;
  loginHref: string;
}) {
  if (!open) return null;

  return (
    <div
      className="auth-modal"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="auth-modal__dialog auth-modal__dialog--gate"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="auth-modal__close"
          onClick={onClose}
          aria-label="Закрыть окно"
        >
          ×
        </button>

        <p className="auth-modal__kicker">{kicker}</p>
        <h2 id={titleId}>Войдите или зарегистрируйтесь</h2>
        <p>{description}</p>

        <div className="auth-modal__actions">
          <Link href={loginHref} className="button button--primary">
            Войти или зарегистрироваться
          </Link>
          <button
            type="button"
            className="button button--ghost"
            onClick={onClose}
          >
            Позже
          </button>
        </div>
      </div>
    </div>
  );
}
