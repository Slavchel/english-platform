import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { getTutorAdminUser } from "@/lib/neuro-tutor/access";
import TutorChat from "./TutorChat";
import "./tutor.css";

export const metadata: Metadata = {
  title: "Нейро-репетитор Эмма — NeoLeng",
  description:
    "Персональный чат с нейро-репетитором Эммой: разбор результатов, слабых тем и план следующего шага.",
};

export const instant = false;

export default async function TutorPage() {
  await connection();
  const admin = await getTutorAdminUser();
  if (!admin) notFound();

  return (
    <section className="page-shell speaking-page tutor-page">
      <div className="container speaking-page__container">
        <header className="speaking-hero">
          <div className="speaking-hero__copy">
            <p className="eyebrow">
              <Link href="/admin">← В админку</Link> · NeoLeng
            </p>
            <h1 className="speaking-title tutor-title">Нейро-репетитор Эмма</h1>
            <p className="speaking-subtitle">
              Расскажите о цели в английском или попросите Эмму разобрать
              результаты тестов и уроков. Она опирается только на ваш профиль
              обучения — без выдуманных ошибок и оценок.
            </p>
          </div>
        </header>
        <div className="speaking-shell">
          <TutorChat />
        </div>
      </div>
    </section>
  );
}
