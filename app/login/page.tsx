import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";

import { prisma } from "@/lib/prisma";
import {
  consentDefinition,
  getMissingConsents,
  type ConsentType,
} from "@/lib/consent/service";
import { verifyConsentTicket } from "@/lib/consent/ticket";
import ConsentCompletionForm from "./ConsentCompletionForm";
import LoginForm from "./LoginForm";

export const metadata: Metadata = {
  title: "Вход — NeoLeng",
  description: "Вход в NeoLeng по ссылке из письма.",
};

export const instant = false;

type LoginPageProps = {
  searchParams: Promise<{ consent?: string | string[] }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const rawTicket = Array.isArray(params.consent)
    ? params.consent[0]
    : params.consent;

  if (rawTicket) {
    const ticket = verifyConsentTicket(rawTicket);

    if (!ticket) {
      return (
        <LoginLayout
          title="Ссылка подтверждения устарела"
          lead="Срок действия ссылки истёк. Вернитесь на страницу входа и попробуйте снова."
        >
          <div className="auth-form">
            <Link href="/login" className="button button--primary">
              Вернуться ко входу
            </Link>
          </div>
        </LoginLayout>
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: ticket.userId },
      select: { id: true, email: true },
    });

    if (!user?.email) {
      return (
        <LoginLayout
          title="Не удалось подтвердить вход"
          lead="Пользователь не найден. Начните вход заново."
        >
          <div className="auth-form">
            <Link href="/login" className="button button--primary">
              Вернуться ко входу
            </Link>
          </div>
        </LoginLayout>
      );
    }

    const missing = await getMissingConsents(user.id);
    const missingItems = missing.map((type: ConsentType) => {
      const definition = consentDefinition(type);
      return {
        type,
        label: definition.label,
        href: definition.href,
      };
    });

    return (
      <LoginLayout
        title="Подтверждение согласий"
        lead={`Вы вошли как ${user.email}. Осталось подтвердить только необходимые документы.`}
      >
        <ConsentCompletionForm
          ticket={rawTicket}
          next={ticket.next}
          missing={missingItems}
        />
      </LoginLayout>
    );
  }

  return (
    <LoginLayout
      title="Вход"
      lead="Введите email — отправим ссылку для входа. Пароль не нужен."
    >
      <LoginForm />
    </LoginLayout>
  );
}

function LoginLayout({
  title,
  lead,
  children,
}: {
  title: string;
  lead: string;
  children: ReactNode;
}) {
  return (
    <section className="page-shell auth-page">
      <div className="container auth-container">
        <p className="eyebrow">NeoLeng · аккаунт</p>
        <h1 className="page-title">{title}</h1>
        <p className="lead">{lead}</p>

        <div className="auth-card">{children}</div>
      </div>
    </section>
  );
}
