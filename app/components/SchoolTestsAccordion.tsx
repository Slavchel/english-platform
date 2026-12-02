"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type SchoolSection = {
  id: string;
  badge: string;
  label: string;
  meta: string;
  description: string;
  details: string;
  href: string;
};

const SECTIONS: SchoolSection[] = [
  {
    id: "2-class",
    badge: "2",
    label: "2 класс",
    meta: "Английский · Spotlight",
    description:
      "Проверим алфавит, знакомые слова, животных и игрушки. Внутри 15 коротких заданий и три блока.",
    details: "15 заданий · 3 блока · 5–7 минут",
    href: "/school-tests/2-class",
  },
  {
    id: "3-class",
    badge: "3",
    label: "3 класс",
    meta: "Английский · Spotlight",
    description:
      "Проверим семью, распорядок дня, увлечения, животных, дом, школу, еду и окружающий мир. Внутри 20 заданий и пять блоков.",
    details: "20 заданий · 5 блоков · 8–10 минут",
    href: "/school-tests/3-class",
  },
];

export default function SchoolTestsAccordion() {
  const [isOpen, setIsOpen] = useState(false);
  const [openSection, setOpenSection] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const closeOnPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("pointerdown", closeOnPointerDown);
    document.addEventListener("keydown", closeOnEscape);

    return () => {
      document.removeEventListener("pointerdown", closeOnPointerDown);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  const togglePanel = () => {
    setIsOpen((current) => !current);
    setOpenSection(null);
  };

  const toggleSection = (id: string) => {
    setOpenSection((current) => (current === id ? null : id));
  };

  return (
    <div className="school-accordion" ref={rootRef}>
      <button
        type="button"
        className={`school-accordion__trigger ${isOpen ? "is-open" : ""}`}
        aria-expanded={isOpen}
        aria-controls="school-tests-panel"
        onClick={togglePanel}
      >
        Школьные тесты
        <span className="school-accordion__chevron" aria-hidden="true" />
      </button>

      {isOpen ? (
        <div
          className="school-accordion__panel"
          id="school-tests-panel"
          role="region"
          aria-label="Школьные тесты"
        >
          <div className="school-accordion__heading">
            <span>Школьные тесты</span>
            <small>2–3 классы · Spotlight</small>
          </div>

          <div className="school-accordion__sections">
            {SECTIONS.map((section) => {
              const expanded = openSection === section.id;
              return (
                <div
                  className={`school-section ${expanded ? "is-expanded" : ""}`}
                  key={section.id}
                >
                  <button
                    type="button"
                    className="school-section__head"
                    aria-expanded={expanded}
                    aria-controls={`school-section-${section.id}`}
                    onClick={() => toggleSection(section.id)}
                  >
                    <span className="school-section__number" aria-hidden="true">
                      {section.badge}
                    </span>
                    <span className="school-section__title">
                      <strong>{section.label}</strong>
                      <small>{section.meta}</small>
                    </span>
                    <span
                      className="school-section__plus"
                      aria-hidden="true"
                    />
                  </button>

                  <div
                    className="school-section__content"
                    id={`school-section-${section.id}`}
                    aria-hidden={!expanded}
                  >
                    <div className="school-section__content-inner">
                      <p>{section.description}</p>
                      <span className="school-section__details">
                        {section.details}
                      </span>
                      <Link
                        href={section.href}
                        className="school-section__cta"
                        onClick={() => setIsOpen(false)}
                      >
                        Перейти к тесту
                        <span aria-hidden="true">→</span>
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <p className="school-accordion__note">
            Остальные классы появятся позже
          </p>
        </div>
      ) : null}
    </div>
  );
}
