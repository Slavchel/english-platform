"use client";

import { useEffect, useRef, useState } from "react";

import TutorMessageContent from "./TutorMessageContent";

interface Message {
  id: string;
  role: string;
  content: string;
  createdAt: string;
}

interface Session {
  id: string;
  status: string;
  analysisDone: boolean;
  createdAt: string;
  messages: Message[];
}

const ANALYSIS_REQUEST =
  "Проанализируй результаты обучения и теста. Опирайся на мои ошибки и не придумывай новые.";

export default function TutorChat() {
  const [session, setSession] = useState<Session | null>(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    void fetch("/api/tutor/session", { method: "POST" })
      .then(async (response) => {
        const payload = (await response.json().catch(() => null)) as
          | { session?: Session; error?: string }
          | null;
        if (!response.ok || !payload?.session) {
          throw new Error(payload?.error || "Не удалось открыть чат.");
        }
        setSession(payload.session);
      })
      .catch((cause: unknown) => {
        setError(cause instanceof Error ? cause.message : "Не удалось открыть чат.");
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [session?.messages, sending]);

  const send = async (override?: string, action?: "analyze") => {
    const content = (override ?? input).trim();
    if (!content || !session || sending || session.status === "closed") return;

    const previousMessages = session.messages;
    const optimisticMessage: Message = {
      id: `optimistic-${Date.now()}`,
      role: "user",
      content,
      createdAt: new Date().toISOString(),
    };

    setSending(true);
    setError(null);
    if (override === undefined) setInput("");
    setSession({
      ...session,
      messages: [...session.messages, optimisticMessage],
    });

    try {
      const response = await fetch("/api/tutor/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: session.id,
          content,
          ...(action ? { action } : {}),
        }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { session?: Session; error?: string }
        | null;

      if (payload?.session) setSession(payload.session);

      if (!response.ok || !payload?.session) {
        setError(payload?.error || "Не удалось получить ответ.");
        if (!payload?.session) {
          setSession({ ...session, messages: previousMessages });
        }
        if (override === undefined) setInput(content);
        return;
      }
    } catch {
      setError("Не удалось получить ответ. Попробуйте ещё раз.");
      setSession({ ...session, messages: previousMessages });
      if (override === undefined) setInput(content);
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return <div className="speaking-chat speaking-loading">Загружаем репетитора…</div>;
  }

  if (!session) {
    return (
      <div className="speaking-chat speaking-loading">
        {error || "Не удалось открыть чат с репетитором."}
      </div>
    );
  }
  const closed = session.status === "closed";

  return (
    <section className="speaking-chat" aria-label="Чат с нейро-репетитором">
      <header className="speaking-chat__header">
        <div className="speaking-teacher">
          <span className="speaking-teacher__mark" aria-hidden="true">
            E
          </span>
          <div>
            <h2>Разговор с Эммой</h2>
            <p className="speaking-teacher__role">
              Эмма · нейро-репетитор
              <span className="speaking-teacher__status">
                <span aria-hidden="true" /> AI online
              </span>
            </p>
          </div>
        </div>
      </header>

      <div className="tutor-analysis-row">
        <button
          type="button"
          className="button button--ghost tutor-analysis-button"
          onClick={() => void send(ANALYSIS_REQUEST, "analyze")}
          disabled={closed || sending || !session}
        >
          Проанализировать результаты обучения / теста
        </button>
      </div>

      <div
        ref={listRef}
        className="speaking-messages"
        role="log"
        aria-live="polite"
      >
        {session.messages.map((message) => (
          <div
            key={message.id}
            className={`speaking-message speaking-message--${
              message.role === "assistant" ? "assistant" : "user"
            }`}
          >
            <span className="speaking-author">
              {message.role === "assistant" ? "Эмма" : "Вы"}
            </span>
            {message.role === "assistant" ? (
              <div className="speaking-bubble speaking-bubble--markdown">
                <TutorMessageContent content={message.content} />
              </div>
            ) : (
              <p className="speaking-bubble">{message.content}</p>
            )}
          </div>
        ))}
        {sending ? (
          <div className="speaking-message speaking-message--assistant speaking-message--typing">
            <span className="speaking-author">Эмма</span>
            <div
              className="speaking-bubble speaking-typing"
              role="status"
              aria-label="Эмма готовит ответ"
            >
              <span />
              <span />
              <span />
            </div>
          </div>
        ) : null}
      </div>

      <div className="speaking-composer">
        <div className="speaking-composer__top">
          <label htmlFor="tutor-input">Сообщение</label>
          <span>Enter — отправить · Shift+Enter — новая строка</span>
        </div>
        <div className="speaking-composer__body">
          <textarea
            id="tutor-input"
            value={input}
            onChange={(event) => {
              setInput(event.target.value);
              if (error) setError(null);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void send();
              }
            }}
            placeholder={
              closed
                ? "Сессия закрыта. Новая будет доступна завтра."
                : sending
                  ? "Эмма готовит ответ…"
                  : "Напишите Эмме…"
            }
            rows={3}
            maxLength={1200}
            disabled={closed || sending}
            aria-invalid={Boolean(error)}
            className="speaking-input ym-disable-keys"
          />
          <button
            type="button"
            onClick={() => void send()}
            disabled={closed || sending || !input.trim()}
            className="button button--primary speaking-send"
          >
            Отправить
          </button>
        </div>
        {error ? (
          <p className="speaking-composer__error" role="alert">
            {error}
          </p>
        ) : (
          <p className="speaking-composer__hint">
            {closed
              ? "Лимит сообщений на сегодня исчерпан."
              : "Можно рассказать о себе или попросить разобрать результаты."}
          </p>
        )}
      </div>

      <footer className="speaking-chat__footer">
        <span>Нейро-репетитор · персональный разбор прогресса</span>
      </footer>
    </section>
  );
}
