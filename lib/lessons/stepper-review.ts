import type { CourseStep, CourseTestQuestion } from "./course";

/**
 * Правки заданий для проверки методистом.
 *
 * Здесь собраны только изменения контента степпера:
 * - практические вопросы, которые повторяли примеры из теории;
 * - вопросы практики, пересекавшиеся с финальными тестами;
 * - порядок шага сортировки в modals_of_ability;
 * - уточнённая теория Be able to.
 *
 * Исходные уроки не переписываются: overrides применяются при выдаче курса.
 */

const practiceOverrides: Record<
  string,
  Record<number, CourseTestQuestion>
> = {
  future_continuous: {
    2: {
      id: "review-future-continuous-practice-time-next-week",
      prompt:
        "This time next week, we ___ (fly) to Rome, so I won't be able to join the call.",
      options: [
        "will fly",
        "will be flying",
        "will flying",
        "will be fly",
      ],
      correctAnswer: "will be flying",
      explanation:
        "This time next week указывает на процесс в конкретный момент будущего. Используем will be + flying.",
    },
  },
  future_perfect: {
    2: {
      id: "review-future-perfect-practice-next-june",
      prompt:
        "By next June, she ___ (complete) her degree and will be looking for a job.",
      options: [
        "will complete",
        "will have completed",
        "will has completed",
        "will have complete",
      ],
      correctAnswer: "will have completed",
      explanation:
        "By next June — момент в будущем, к которому действие уже завершится. Нужна форма will have + completed.",
    },
    11: {
      id: "review-future-perfect-practice-platform",
      prompt:
        "The train ___ (not / leave) before we reach the platform, so we still have a few minutes.",
      options: [
        "won't leave",
        "won't have left",
        "won't has left",
        "won't have leaving",
      ],
      correctAnswer: "won't have left",
      explanation:
        "К моменту, когда мы окажемся на платформе, поезд ещё не уедет. Отрицание Future Perfect: won't have + left.",
    },
  },
  past_perfect: {
    5: {
      id: "review-past-perfect-practice-guests",
      prompt:
        "By the time the guests arrived, we ___ (already / prepare) dinner.",
      options: [
        "had already prepared",
        "already prepared",
        "have already prepared",
        "were already preparing",
      ],
      correctAnswer: "had already prepared",
      explanation:
        "Ужин был готов раньше прихода гостей — Past Perfect: had already prepared.",
    },
    14: {
      id: "review-past-perfect-practice-cinema",
      prompt:
        "When we arrived at the cinema, the film ___ (already / start), so we missed the opening scene.",
      options: [
        "had already started",
        "already started",
        "has already started",
        "was already starting",
      ],
      correctAnswer: "had already started",
      explanation:
        "Фильм начался раньше нашего прихода — Past Perfect: had already started.",
    },
  },
  present_perfect_continuous: {
    2: {
      id: "review-present-perfect-continuous-practice-brother",
      prompt:
        "My brother ___ (learn) Spanish for two years and can already hold a simple conversation.",
      options: [
        "learns",
        "is learning",
        "has been learning",
        "have been learning",
      ],
      correctAnswer: "has been learning",
      explanation:
        "Процесс начался два года назад и продолжается сейчас. С he используем has been + learning.",
    },
    7: {
      id: "review-present-perfect-continuous-practice-ground",
      prompt:
        "The ground is wet because it ___ (rain) since early morning.",
      options: [
        "rains",
        "is raining",
        "has been raining",
        "have been raining",
      ],
      correctAnswer: "has been raining",
      explanation:
        "Since early morning подчёркивает длительность процесса, а мокрый асфальт — его результат. It: has been + raining.",
    },
  },
  quantifiers_both_either_neither: {
    8: {
      id: "review-quantifiers-practice-brothers-car",
      prompt:
        "___ of my two brothers has a car, so we usually take the bus.",
      options: ["Both", "Either", "Neither", "All"],
      correctAnswer: "Neither",
      explanation:
        "Ни у одного из двух братьев нет машины. Для отрицания «ни один из двух» используем Neither.",
    },
  },
};

const abilityTheory: Extract<CourseStep, { kind: "theory" }> = {
  kind: "theory",
  eyebrow: "Шаг · Be able to",
  title: "Be able to: когда can не подходит",
  paragraphs: [
    "Be able to переводится как «быть в состоянии что-то сделать» или «иметь возможность». По смыслу он близок к can, но нужен там, где can грамматически невозможен.",
    "После will, have, might и других модальных глаголов can не ставится. Вместо него используем be able to: I will be able to help tomorrow — «Завтра я смогу помочь».",
    "Для конкретного успешного действия в прошлом используем was/were able to, а не could: We were able to escape — «Нам удалось выбраться».",
  ],
  examples: [
    {
      en: "I will be able to help tomorrow.",
      ru: "Завтра я смогу помочь.",
    },
    {
      en: "She has been able to work here.",
      ru: "У неё была возможность здесь работать.",
    },
    {
      en: "We were able to escape.",
      ru: "Нам удалось выбраться.",
    },
  ],
  note: "Be able to = быть в состоянии / иметь возможность. После be able to всегда to + глагол.",
};

function isAbilityTheory(step: CourseStep): boolean {
  return (
    step.kind === "theory" &&
    (step.eyebrow.toLowerCase().includes("be able to") ||
      step.title.toLowerCase().includes("be able to"))
  );
}

function isAbilitySorting(step: CourseStep): boolean {
  return (
    step.kind === "sorting" &&
    step.title.toLowerCase().includes("способност")
  );
}

export function applyStepperReview(
  topic: string,
  course: readonly CourseStep[],
): readonly CourseStep[] {
  let reviewed: CourseStep[] = course.map((step, index) => {
    const practiceOverride = practiceOverrides[topic]?.[index];
    if (step.kind === "practice" && practiceOverride) {
      return {
        ...step,
        customQuestion: practiceOverride,
        questionIndex: undefined,
      };
    }

    if (topic === "modals_of_ability" && isAbilityTheory(step)) {
      return { ...abilityTheory };
    }

    return step;
  });

  if (topic === "modals_of_ability") {
    const sortingIndex = reviewed.findIndex(isAbilitySorting);
    const theoryIndex = reviewed.findIndex(isAbilityTheory);

    if (sortingIndex >= 0 && theoryIndex >= 0) {
      const sortingStep = reviewed[sortingIndex];
      reviewed = reviewed.filter((_, index) => index !== sortingIndex);

      const nextTheoryIndex = reviewed.findIndex(isAbilityTheory);
      const practiceAfterTheory = reviewed.findIndex(
        (step, index) => index > nextTheoryIndex && step.kind === "practice",
      );
      const insertAt =
        practiceAfterTheory >= 0
          ? practiceAfterTheory + 1
          : nextTheoryIndex + 1;

      reviewed.splice(insertAt, 0, sortingStep);
    }

    reviewed = reviewed.map((step, index) => ({
      ...step,
      eyebrow: step.eyebrow.replace(
        /^Шаг(?:\s+\d+)?\s*·\s*/,
        `Шаг ${index + 1} · `,
      ),
    }));
  }

  return reviewed;
}
