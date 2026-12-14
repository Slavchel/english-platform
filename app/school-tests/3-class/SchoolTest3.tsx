"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { recordLearningEventClient } from "@/lib/learning/client";
import { LESSON_CATALOG } from "@/lib/lessons/catalog";
import { shuffleWithSeedDifferent } from "@/lib/lessons/shuffle";

type Block = 1 | 2 | 3 | 4 | 5;

type Category =
  | "family"
  | "routines"
  | "present-simple"
  | "hobbies"
  | "pets"
  | "past"
  | "school"
  | "home"
  | "there-is"
  | "food"
  | "quantifiers"
  | "seasons"
  | "months"
  | "countries"
  | "holidays";

type BaseQuestion = {
  id: number;
  block: Block;
  category: Category;
  explanation: string;
  hint?: string;
};

type ChoiceQuestion = BaseQuestion & {
  mechanic: "choice";
  question: string;
  options: string[];
  correct: string;
};

type ReadingQuestion = BaseQuestion & {
  mechanic: "reading";
  passage?: string;
  dialogue?: { speaker: string; line: string }[];
  image?: string;
  imageAlt?: string;
  question: string;
  options: string[];
  correct: string;
};

type ImageChoiceQuestion = BaseQuestion & {
  mechanic: "image-choice";
  question: string;
  options: { label: string; src: string; alt: string }[];
  correct: string;
};

type MatchImage = {
  id: string;
  src: string;
  alt: string;
  answer: string;
};

type MatchQuestion = BaseQuestion & {
  mechanic: "match";
  instruction: string;
  images: MatchImage[];
  words: string[];
};

type SequenceSpot = {
  id: string;
  label: string;
  x: number;
  y: number;
};

type SequenceQuestion = BaseQuestion & {
  mechanic: "sequence";
  question: string;
  image: string;
  imageAlt: string;
  order: string[];
  spots: SequenceSpot[];
};

type FillQuestion = BaseQuestion & {
  mechanic: "fill";
  question: string;
  parts: string[];
  blanks: { options: string[]; correct: string }[];
};

type Question =
  | ChoiceQuestion
  | ReadingQuestion
  | ImageChoiceQuestion
  | MatchQuestion
  | SequenceQuestion
  | FillQuestion;

const BLOCKS: Record<
  Block,
  { title: string; short: string; advice: string }
> = {
  1: {
    title: "About Me & My Day",
    short: "Семья и распорядок дня",
    advice:
      "Повтори членов семьи, ежедневные действия и Present Simple: I go, she goes, he has breakfast.",
  },
  2: {
    title: "Weekend, Hobbies & Pets",
    short: "Увлечения, животные и выходные",
    advice:
      "Повтори хобби, животных и enjoy + V-ing, а также рассказ о событиях в прошлом.",
  },
  3: {
    title: "My Home & School",
    short: "Дом, мебель и школа",
    advice:
      "Повтори мебель, школьные предметы, There is / There are и предлоги места.",
  },
  4: {
    title: "Food & Shopping",
    short: "Еда и покупки",
    advice:
      "Повтори продукты, напитки, some / any и much / many в вопросах.",
  },
  5: {
    title: "My World",
    short: "Времена года и страны",
    advice:
      "Повтори времена года, месяцы, страны, столицы и достопримечательности.",
  },
};

const CATEGORY_LESSON_TOPIC: Partial<Record<Category, string>> = {
  family: "present_simple",
  routines: "present_simple",
  "present-simple": "present_simple",
  hobbies: "present_simple",
  pets: "modals_of_ability",
  past: "past_simple",
  school: "prepositions_of_place",
  home: "prepositions_of_place",
  "there-is": "there_is_there_are",
  food: "some_any_no_every",
  quantifiers: "much_many_a_lot_of_little_few",
  seasons: "prepositions_of_time_in_on_at",
  months: "prepositions_of_time_in_on_at",
};

const LESSON_BY_TOPIC = new Map(
  LESSON_CATALOG.map((lesson) => [lesson.topic, lesson]),
);

const QUESTIONS: Question[] = [
  {
    id: 1,
    mechanic: "choice",
    block: 1,
    category: "family",
    question: "Как по-английски «мама»?",
    options: ["Mother", "Father", "Sister", "Brother"],
    correct: "Mother",
    explanation: "Mother — мама. Father — папа, sister — сестра, brother — брат.",
  },
  {
    id: 2,
    mechanic: "choice",
    block: 1,
    category: "routines",
    question: "What do people usually do in the morning?",
    options: [
      "They have breakfast.",
      "They play football.",
      "They go to bed.",
      "They watch TV.",
    ],
    correct: "They have breakfast.",
    explanation:
      "In the morning people usually have breakfast — утром люди обычно завтракают. Для they используем have breakfast.",
  },
  {
    id: 3,
    mechanic: "choice",
    block: 1,
    category: "present-simple",
    question: "My sister usually ___ to school in the morning.",
    options: ["go", "goes", "going", "went"],
    correct: "goes",
    hint:
      "Обрати внимание на подлежащее my sister и слово usually. Какая форма глагола нужна для she?",
    explanation:
      "My sister = she. В Present Simple к глаголу добавляем -s: she goes to school.",
  },
  {
    id: 4,
    mechanic: "reading",
    block: 1,
    category: "routines",
    passage:
      "Hello! My name is Ben. I am nine. I live with my mum, dad and little sister. I get up at seven o'clock. I have breakfast and go to school. In the evening, I do my homework.",
    image: "/school-tests/3-class/q4-bens-day.png",
    imageAlt: "Ben делает уроки за письменным столом",
    question: "Во сколько Бен встаёт?",
    options: [
      "В семь часов.",
      "В восемь часов.",
      "В девять часов.",
      "В шесть часов.",
    ],
    correct: "В семь часов.",
    explanation:
      "В тексте сказано: I get up at seven o'clock — Бен встаёт в семь часов.",
  },
  {
    id: 5,
    mechanic: "image-choice",
    block: 2,
    category: "hobbies",
    question: "Look at the three pictures. Which picture shows sports?",
    options: [
      {
        label: "Music",
        src: "/school-tests/3-class/q5-music.png",
        alt: "Ребёнок играет на музыкальном инструменте",
      },
      {
        label: "Sports",
        src: "/school-tests/3-class/q5-sport.png",
        alt: "Ребёнок играет в футбол",
      },
      {
        label: "Games",
        src: "/school-tests/3-class/q5-games.png",
        alt: "Дети играют в настольную игру",
      },
    ],
    correct: "Sports",
    explanation:
      "Sports — спорт. На картинке Sports ребёнок играет в футбол; music — музыка, games — игры.",
  },
  {
    id: 6,
    mechanic: "match",
    block: 2,
    category: "pets",
    instruction:
      "Соедини животных с их английскими названиями: horse, kangaroo, fish.",
    images: [
      {
        id: "horse",
        src: "/school-tests/3-class/q6-horse.png",
        alt: "Лошадь",
        answer: "horse",
      },
      {
        id: "kangaroo",
        src: "/school-tests/3-class/q6-kangaroo.png",
        alt: "Кенгуру",
        answer: "kangaroo",
      },
      {
        id: "fish",
        src: "/school-tests/3-class/q6-fish.png",
        alt: "Рыба",
        answer: "fish",
      },
    ],
    words: ["horse", "kangaroo", "fish"],
    explanation:
      "Horse — лошадь, kangaroo — кенгуру, fish — рыба. Это названия животных по-английски.",
  },
  {
    id: 7,
    mechanic: "choice",
    block: 2,
    category: "hobbies",
    question: "My friends enjoy ___ games after school.",
    options: ["play", "plays", "playing", "played"],
    correct: "playing",
    explanation:
      "После enjoy используем глагол с -ing: enjoy playing games. Enjoy означает «нравится».",
  },
  {
    id: 8,
    mechanic: "reading",
    block: 2,
    category: "past",
    passage:
      "Last Saturday, Tom went to the park with his parents. They had a picnic in the park. Tom played football with his dad. In the evening, they watched a funny film. On Sunday, Tom helped his parents at home.",
    image: "/school-tests/3-class/q8-picnic.png",
    imageAlt: "Том с родителями на пикнике в парке",
    question: "Что Том делал в воскресенье?",
    options: [
      "Он играл в футбол.",
      "Он смотрел фильм.",
      "Он помогал своим родителям.",
      "Он навещал своего учителя.",
    ],
    correct: "Он помогал своим родителям.",
    hint: "Найди в рассказе предложение, в котором говорится о Sunday.",
    explanation:
      "On Sunday, Tom helped his parents — в воскресенье Том помогал родителям. Weekend — выходные.",
  },
  {
    id: 9,
    mechanic: "match",
    block: 3,
    category: "school",
    instruction:
      "Соедини школьные предметы с их английскими названиями.",
    images: [
      {
        id: "pencil",
        src: "/school-tests/3-class/q9-pencil.png",
        alt: "Карандаш",
        answer: "pencil",
      },
      {
        id: "book",
        src: "/school-tests/3-class/q9-book.png",
        alt: "Книга",
        answer: "book",
      },
      {
        id: "computer",
        src: "/school-tests/3-class/q9-computer.png",
        alt: "Компьютер",
        answer: "computer",
      },
      {
        id: "schoolbag",
        src: "/school-tests/3-class/q9-schoolbag.png",
        alt: "Школьный рюкзак",
        answer: "schoolbag",
      },
    ],
    words: ["pencil", "book", "computer", "schoolbag"],
    explanation:
      "Pencil — карандаш, book — книга, computer — компьютер, schoolbag — школьный рюкзак.",
  },
  {
    id: 10,
    mechanic: "sequence",
    block: 3,
    category: "home",
    question:
      "Найди предметы в комнате в указанном порядке: bed → lamp → chair → book → window.",
    image: "/school-tests/3-class/q10-bedroom.jpg",
    imageAlt:
      "Детская спальня с кроватью, лампой, стулом, книгой и окном",
    order: ["bed", "lamp", "chair", "book", "window"],
    spots: [
      { id: "window", label: "window", x: 55, y: 35 },
      { id: "bed", label: "bed", x: 38, y: 70 },
      { id: "lamp", label: "lamp", x: 60, y: 52.5 },
      { id: "chair", label: "chair", x: 72, y: 69 },
      { id: "book", label: "book", x: 63, y: 58.5 },
    ],
    explanation:
      "Bed — кровать, lamp — лампа, chair — стул, book — книга, window — окно. Все предметы находятся в комнате.",
  },
  {
    id: 11,
    mechanic: "fill",
    block: 3,
    category: "there-is",
    question:
      "Выбери подходящие слова и заполни пропуски в описании комнаты.",
    parts: [
      "There ",
      " a bed in my room. My books are ",
      " the desk. The chair is ",
      " the desk.",
    ],
    blanks: [
      { options: ["is", "are"], correct: "is" },
      { options: ["on", "under"], correct: "on" },
      { options: ["next to", "in"], correct: "next to" },
    ],
    hint:
      "Сначала проверь, говорим ли мы об одном предмете или нескольких. Затем подумай, где именно находятся книги и стул.",
    explanation:
      "There is a bed — одна кровать. Books are on the desk — книги на столе. The chair is next to the desk — стул рядом со столом.",
  },
  {
    id: 12,
    mechanic: "reading",
    block: 3,
    category: "school",
    passage:
      "This is our classroom. There are six desks and seven chairs. The teacher's table is in front of the board. There is a red apple on the teacher's table. A big clock is above the door.",
    image: "/school-tests/3-class/q12-classroom.jpg",
    imageAlt: "Классная комната с партами и доской",
    question: "Где находится красное яблоко?",
    options: [
      "Под партой.",
      "На учительском столе.",
      "На подоконнике.",
      "На парте.",
    ],
    correct: "На учительском столе.",
    hint: "Найди в тексте предложение, в котором говорится о red apple.",
    explanation:
      "There is a red apple on the teacher's table — красное яблоко лежит на учительском столе.",
  },
  {
    id: 13,
    mechanic: "choice",
    block: 4,
    category: "food",
    question: "Как по-английски «апельсин»?",
    options: ["Apple", "Orange", "Bread", "Cheese"],
    correct: "Orange",
    explanation:
      "Orange — апельсин. Apple — яблоко, bread — хлеб, cheese — сыр.",
  },
  {
    id: 14,
    mechanic: "choice",
    block: 4,
    category: "quantifiers",
    question: "Are there ___ bananas in the kitchen?",
    options: ["some", "any", "much", "a"],
    correct: "any",
    hint:
      "Вспомни, какое слово обычно используется в вопросах, когда мы спрашиваем о наличии нескольких предметов.",
    explanation:
      "В вопросах с несколькими предметами используем any: Are there any bananas?",
  },
  {
    id: 15,
    mechanic: "choice",
    block: 4,
    category: "quantifiers",
    question: "How ___ apples do you need?",
    options: ["much", "many", "a lot", "any"],
    correct: "many",
    hint:
      "Подумай, можно ли посчитать apples поштучно или это слово обозначает то, что нельзя посчитать по отдельности.",
    explanation:
      "Apples можно посчитать: one apple, two apples. Поэтому How many apples?",
  },
  {
    id: 16,
    mechanic: "reading",
    block: 4,
    category: "food",
    dialogue: [
      { speaker: "Waiter", line: "Hello! What would you like?" },
      {
        speaker: "Child",
        line: "I'd like a cheese sandwich and some orange juice, please.",
      },
      { speaker: "Waiter", line: "Here you are." },
      { speaker: "Child", line: "Thank you!" },
    ],
    question: "Что ребёнок хочет выпить?",
    options: ["Яблочный сок", "Апельсиновый сок", "Молоко", "Воду"],
    correct: "Апельсиновый сок",
    hint: "Найди в ответе ребёнка слова, которые называют напиток.",
    explanation:
      "Ребёнок сказал: some orange juice. Значит, он хочет апельсиновый сок.",
  },
  {
    id: 17,
    mechanic: "match",
    block: 5,
    category: "seasons",
    instruction:
      "Соедини времена года с английскими названиями. Обрати внимание на подсказки на картинках.",
    images: [
      {
        id: "spring",
        src: "/school-tests/3-class/q17-spring.png",
        alt: "Весна: цветущее дерево",
        answer: "spring",
      },
      {
        id: "summer",
        src: "/school-tests/3-class/q17-summer.png",
        alt: "Лето: солнце и подсолнухи",
        answer: "summer",
      },
      {
        id: "autumn",
        src: "/school-tests/3-class/q17-autumn.png",
        alt: "Осень: жёлтые листья",
        answer: "autumn",
      },
      {
        id: "winter",
        src: "/school-tests/3-class/q17-winter.png",
        alt: "Зима: снеговик",
        answer: "winter",
      },
    ],
    words: ["spring", "summer", "autumn", "winter"],
    explanation:
      "Spring — весна, summer — лето, autumn — осень, winter — зима.",
  },
  {
    id: 18,
    mechanic: "choice",
    block: 5,
    category: "months",
    question: "Which month comes after September?",
    options: ["August", "October", "November", "December"],
    correct: "October",
    hint: "Вспомни порядок месяцев в календаре.",
    explanation:
      "После September идёт October. Months — месяцы; October — октябрь.",
  },
  {
    id: 19,
    mechanic: "match",
    block: 5,
    category: "countries",
    instruction:
      "Соедини достопримечательности с подходящими карточками стран.",
    images: [
      {
        id: "red-square",
        src: "/school-tests/3-class/q19-red-square.png",
        alt: "Красная площадь",
        answer: "Russia — Moscow — Red Square",
      },
      {
        id: "big-ben",
        src: "/school-tests/3-class/q19-big-ben.png",
        alt: "Биг-Бен",
        answer: "The UK — London — Big Ben",
      },
      {
        id: "white-house",
        src: "/school-tests/3-class/q19-white-house.png",
        alt: "Белый дом",
        answer: "The USA — Washington, D.C. — the White House",
      },
    ],
    words: [
      "Russia — Moscow — Red Square",
      "The UK — London — Big Ben",
      "The USA — Washington, D.C. — the White House",
    ],
    explanation:
      "Russia — Moscow — Red Square; The UK — London — Big Ben; The USA — Washington, D.C. — the White House.",
  },
  {
    id: 20,
    mechanic: "reading",
    block: 5,
    category: "holidays",
    passage:
      "New Year's Day is on the first of January. In Russia, many families celebrate this holiday at home. They decorate a New Year tree, have a festive dinner and give presents. The youngest children usually put their presents under the New Year tree.",
    image: "/school-tests/3-class/q20-new-year.png",
    imageAlt: "Семья украшает новогоднюю ёлку",
    question: "Where do the youngest children usually put their presents?",
    options: [
      "Under the New Year tree",
      "On the table",
      "In the school bag",
      "Near the door",
    ],
    correct: "Under the New Year tree",
    hint:
      "In the text, find the sentence about the youngest children and their presents.",
    explanation:
      "The text says: The youngest children usually put their presents under the New Year tree.",
  },
];

function normalize(value: string) {
  return value
    .toLowerCase()
    .replace(/[.!?]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function formatMatchLabel(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function imageUrlsFor(question: Question): string[] {
  if (question.mechanic === "reading") {
    return question.image ? [question.image] : [];
  }
  if (question.mechanic === "image-choice") {
    return question.options.map((option) => option.src);
  }
  if (question.mechanic === "match") {
    return question.images.map((image) => image.src);
  }
  if (question.mechanic === "sequence") {
    return [question.image];
  }
  return [];
}

function Media({
  src,
  alt,
  className = "",
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  return (
    <div className={`g3-media ${className}`}>
      <Image
        src={src}
        alt={alt}
        fill
        unoptimized
        sizes="(max-width: 760px) 92vw, 48vw"
      />
    </div>
  );
}

export default function SchoolTest3() {
  const [started, setStarted] = useState(false);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, boolean>>({});
  const [responses, setResponses] = useState<
    Record<number, ResponseSnapshot>
  >({});
  const [finished, setFinished] = useState(false);

  const question = QUESTIONS[index];
  const score = Object.values(answers).filter(Boolean).length;
  const percent = ((index + 1) / QUESTIONS.length) * 100;

  useEffect(() => {
    if (!started) return;

    const urls = Array.from(
      new Set(QUESTIONS.slice(index, index + 5).flatMap(imageUrlsFor)),
    );
    if (!urls.length) return;

    const timer = window.setTimeout(() => {
      urls.forEach((src) => {
        const image = new window.Image();
        image.decoding = "async";
        image.src = src;
      });
    }, 120);

    return () => window.clearTimeout(timer);
  }, [index, started]);

  const complete = (correct: boolean, response: ResponseSnapshot) => {
    if (answers[question.id] !== undefined) return;

    void recordLearningEventClient({
      source: "school_test",
      topic: question.category,
      isCorrect: correct,
      userAnswer: JSON.stringify(response),
      stepIndex: index,
    });

    setAnswers((current) =>
      current[question.id] !== undefined
        ? current
        : { ...current, [question.id]: correct },
    );
    setResponses((current) =>
      current[question.id] !== undefined
        ? current
        : { ...current, [question.id]: response },
    );
  };

  const next = () => {
    if (index === QUESTIONS.length - 1) {
      setFinished(true);
      return;
    }
    setIndex((current) => current + 1);
  };

  const restart = () => {
    setStarted(false);
    setIndex(0);
    setAnswers({});
    setResponses({});
    setFinished(false);
  };

  if (!started) {
    return (
      <section className="school-test-page school-test-page--grade3">
        <div className="school-test-decor" aria-hidden="true">
          <span className="school-star school-star--one" />
          <span className="school-star school-star--two" />
          <span className="school-dot school-dot--one" />
          <span className="school-dot school-dot--two" />
        </div>
        <div className="school-test-shell">
          <div className="g3-hero">
            <div className="g3-hero__copy">
              <p className="school-test-eyebrow">NeoLeng · школьные тесты</p>
              <h1>Английский 3 класс</h1>
              <p className="g3-hero__lead">
                Проверь свои знания английского: повседневные дела, увлечения,
                животные, дом, школа, еда, покупки и окружающий мир. Играй,
                отвечай на вопросы и разбирай ошибки!
              </p>
              <div className="school-hero-meta">
                <span>20 вопросов</span>
                <span>5 блоков</span>
                <span>8–10 минут</span>
              </div>
              <button
                type="button"
                className="school-start-button"
                onClick={() => setStarted(true)}
              >
                Начать тест
              </button>
            </div>
            <aside className="g3-hero__panel">
              <span className="g3-hero__panel-label">Что внутри</span>
              <div className="g3-hero__blocks">
                {(Object.keys(BLOCKS) as unknown as Block[]).map((block) => (
                  <div className="g3-hero__block-row" key={block}>
                    <span>0{block}</span>
                    <div>
                      <strong>{BLOCKS[block].title}</strong>
                      <small>{BLOCKS[block].short}</small>
                    </div>
                  </div>
                ))}
              </div>
              <div className="g3-hero__panel-note">
                4 задания в каждом блоке. В конце — разбор ошибок и
                рекомендации.
              </div>
            </aside>
          </div>
        </div>
      </section>
    );
  }

  if (finished) {
    return (
      <ResultScreen
        score={score}
        answers={answers}
        onRestart={restart}
      />
    );
  }

  return (
    <section className="school-test-page school-test-page--grade3">
      <div className="school-test-decor" aria-hidden="true">
        <span className="school-star school-star--one" />
        <span className="school-dot school-dot--one" />
      </div>
      <div className="school-test-shell">
        <div className="school-test-progress-head">
          <Link href="/" className="school-back-link">
            ← На главную
          </Link>
          <span>
            Вопрос {index + 1} из {QUESTIONS.length}
          </span>
        </div>
        <div className="school-progress" aria-label="Прогресс теста">
          <span className="school-progress__fill" style={{ width: `${percent}%` }} />
          <span
            className="school-progress__marker"
            style={{ left: `${percent}%` }}
            aria-hidden="true"
          />
        </div>
        <div className="school-progress-dots g3-progress-dots" aria-hidden="true">
          {QUESTIONS.map((item, dotIndex) => (
            <span
              key={item.id}
              className={`${dotIndex < index ? "is-done" : ""} ${
                dotIndex === index ? "is-current" : ""
              }`}
            />
          ))}
        </div>
        <div className="g3-question-wrap" key={question.id}>
          <QuestionHeader
            question={question}
            onBack={index > 0 ? () => setIndex((current) => current - 1) : undefined}
          />
          <QuestionView
            question={question}
            initial={responses[question.id]}
            onComplete={complete}
            onNext={next}
            isLast={index === QUESTIONS.length - 1}
          />
        </div>
      </div>
    </section>
  );
}

function QuestionHeader({
  question,
  onBack,
}: {
  question: Question;
  onBack?: () => void;
}) {
  return (
    <div className="g3-question-header">
      <div className="g3-question-header__left">
        {onBack ? (
          <button type="button" className="school-back-button" onClick={onBack}>
            ← Назад
          </button>
        ) : null}
        <span className="school-question__badge">
          Вопрос {question.id} из 20
        </span>
      </div>
      <div className="g3-question-meta">
        <strong>{BLOCKS[question.block].title}</strong>
        <span>{BLOCKS[question.block].short}</span>
        <span>4 задания в блоке</span>
      </div>
    </div>
  );
}

type ResponseSnapshot = {
  selected: string | number | null;
  matches: Record<string, string>;
  sequence: string[];
  fill: string[];
  checked: boolean;
  correct: boolean;
};

function QuestionView({
  question,
  initial,
  onComplete,
  onNext,
  isLast,
}: {
  question: Question;
  initial?: ResponseSnapshot;
  onComplete: (correct: boolean, response: ResponseSnapshot) => void;
  onNext: () => void;
  isLast: boolean;
}) {
  const [selected, setSelected] = useState<string | number | null>(
    initial?.selected ?? null,
  );
  const [matches, setMatches] = useState<Record<string, string>>(
    initial?.matches ?? {},
  );
  const [sequence, setSequence] = useState<string[]>(initial?.sequence ?? []);
  const [fill, setFill] = useState<string[]>(initial?.fill ?? []);
  const [checked, setChecked] = useState(initial?.checked ?? false);
  const [correct, setCorrect] = useState(initial?.correct ?? false);
  const [hint, setHint] = useState(false);
  const [message, setMessage] = useState("");
  const [openBlank, setOpenBlank] = useState<number | null>(null);
  const [matchImage, setMatchImage] = useState<string | null>(null);

  const words = useMemo(
    () =>
      question.mechanic === "match"
        ? shuffleWithSeedDifferent(question.words, `g3-match-${question.id}`)
        : [],
    [question],
  );

  const snapshot = (value: boolean, extra: Partial<ResponseSnapshot> = {}) => ({
    selected,
    matches,
    sequence,
    fill,
    checked: true,
    correct: value,
    ...extra,
  });

  const finish = (value: boolean, extra: Partial<ResponseSnapshot> = {}) => {
    setChecked(true);
    setCorrect(value);
    onComplete(value, snapshot(value, extra));
  };

  const checkChoice = () => {
    if (question.mechanic !== "choice" || selected === null) return;
    finish(selected === question.correct);
  };

  const checkImageChoice = () => {
    if (question.mechanic !== "image-choice" || selected === null) return;
    finish(selected === question.correct);
  };

  const checkReading = () => {
    if (question.mechanic !== "reading" || selected === null) return;
    finish(selected === question.correct);
  };

  const checkFill = () => {
    if (question.mechanic !== "fill") return;
    const value = question.blanks.every(
      (blank, index) => fill[index] === blank.correct,
    );
    finish(value, { fill });
  };

  const chooseMatchImage = (id: string) => {
    if (checked) return;
    setMatchImage(id);
  };

  const chooseMatchWord = (word: string) => {
    if (checked || !matchImage || question.mechanic !== "match") return;
    const image = question.images.find((item) => item.id === matchImage);
    if (!image) return;
    setMatches({ ...matches, [image.id]: word });
    setMatchImage(null);
  };

  const checkMatch = () => {
    if (question.mechanic !== "match") return;
    const allCorrect = question.images.every(
      (image) => matches[image.id] === image.answer,
    );
    finish(allCorrect, { matches });
  };

  const clickSpot = (id: string) => {
    if (question.mechanic !== "sequence" || checked) return;
    const target = question.order[sequence.length];
    if (id === target) {
      const nextSequence = [...sequence, id];
      setSequence(nextSequence);
      setMessage("");
      if (nextSequence.length === question.order.length) {
        setChecked(true);
        setCorrect(true);
        onComplete(true, {
          selected,
          matches,
          sequence: nextSequence,
          fill,
          checked: true,
          correct: true,
        });
      }
    } else {
      setMessage("Это не следующий предмет. Посмотри на подсказку.");
    }
  };

  const hintButton =
    question.hint && !checked ? (
      <button
        type="button"
        className="school-hint-button"
        onClick={() => setHint((value) => !value)}
      >
        {hint ? "Скрыть подсказку" : "Подсказка"}
      </button>
    ) : null;

  const currentSequenceTarget =
    question.mechanic === "sequence"
      ? question.order[sequence.length]
      : undefined;

  return (
    <div className="g3-question">
      {question.mechanic === "choice" ? (
        <div className="g3-choice-layout">
          <div className="g3-prompt">
            <span className="g3-kicker">
              {BLOCKS[question.block].short}
            </span>
            <h1>{question.question}</h1>
            <div className="g3-choice-grid">
              {question.options.map((option, index) => (
                <button
                  type="button"
                  key={option}
                  className={`g3-choice ${selected === option ? "is-selected" : ""} ${
                    checked && option === question.correct ? "is-correct" : ""
                  }`}
                  onClick={() => !checked && setSelected(option)}
                  disabled={checked}
                >
                  <span>{String.fromCharCode(65 + index)}</span>
                  {option}
                </button>
              ))}
            </div>
            {!checked ? (
              <button
                type="button"
                className="school-primary-button"
                disabled={selected === null}
                onClick={checkChoice}
              >
                Проверить
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {question.mechanic === "image-choice" ? (
        <div className="g3-choice-layout g3-choice-layout--wide">
          <div className="g3-prompt">
            <span className="g3-kicker">Выбери картинку</span>
            <h1>{question.question}</h1>
            <div className="g3-image-choice-grid">
              {question.options.map((option) => (
                <button
                  type="button"
                  key={option.label}
                  className={`g3-image-choice ${
                    selected === option.label ? "is-selected" : ""
                  } ${checked && option.label === question.correct ? "is-correct" : ""}`}
                  onClick={() => !checked && setSelected(option.label)}
                  disabled={checked}
                  aria-label={option.alt}
                >
                  <Media src={option.src} alt={option.alt} />
                </button>
              ))}
            </div>
            {!checked ? (
              <button
                type="button"
                className="school-primary-button"
                disabled={selected === null}
                onClick={checkImageChoice}
              >
                Проверить
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {question.mechanic === "reading" ? (
        <div className="g3-reading-layout">
          <div className="g3-reading-panel">
            <span className="g3-kicker">Прочитай</span>
            {question.image ? (
              <Media src={question.image} alt={question.imageAlt ?? "Иллюстрация к тексту"} />
            ) : null}
            {question.passage ? <p>{question.passage}</p> : null}
            {question.dialogue ? (
              <div className="g3-dialogue">
                {question.dialogue.map((line, index) => (
                  <div
                    className={`g3-dialogue__line ${
                      line.speaker === "Child" ? "is-child" : ""
                    }`}
                    key={`${line.speaker}-${index}`}
                  >
                    <strong>{line.speaker}</strong>
                    <p>{line.line}</p>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
          <div className="g3-reading-side">
            <h1>{question.question}</h1>
            <div className="g3-choice-grid g3-choice-grid--reading">
              {question.options.map((option, index) => (
                <button
                  type="button"
                  key={option}
                  className={`g3-choice ${selected === option ? "is-selected" : ""} ${
                    checked && option === question.correct ? "is-correct" : ""
                  }`}
                  onClick={() => !checked && setSelected(option)}
                  disabled={checked}
                >
                  <span>{String.fromCharCode(65 + index)}</span>
                  {option}
                </button>
              ))}
            </div>
            {!checked ? (
              <button
                type="button"
                className="school-primary-button"
                disabled={selected === null}
                onClick={checkReading}
              >
                Проверить
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {question.mechanic === "match" ? (
        <div className={`g3-match ${question.id === 17 ? "g3-match--seasons" : ""} ${question.id === 6 || question.id === 19 ? "g3-match--three" : ""}`}>
          <div className="g3-match__intro">
            <span className="g3-kicker">Соедини пары</span>
            <p>{question.instruction}</p>
          </div>
          <div className="g3-match__images">
            {question.images.map((image) => {
              const paired = Boolean(matches[image.id]);
              const isCorrectPair =
                checked && matches[image.id] === image.answer;
              const isWrongPair = checked && paired && !isCorrectPair;
              return (
                <button
                  type="button"
                  key={image.id}
                  className={`g3-match__image ${
                    matchImage === image.id ? "is-selected" : ""
                  } ${paired ? "is-paired" : ""} ${
                    isCorrectPair ? "is-correct" : ""
                  } ${isWrongPair ? "is-wrong" : ""}`}
                  onClick={() => chooseMatchImage(image.id)}
                  disabled={checked}
                >
                  <Media src={image.src} alt={image.alt} />
                  {isCorrectPair ? (
                    <span className="g3-match__check">✓</span>
                  ) : null}
                </button>
              );
            })}
          </div>
          <div className="g3-match__words">
            {words.map((word) => {
              const paired = Object.values(matches).includes(word);
              return (
                <button
                  type="button"
                  key={word}
                  className={`g3-match__word ${paired ? "is-paired" : ""}`}
                  onClick={() => chooseMatchWord(word)}
                  disabled={paired || checked || !matchImage}
                >
                  {formatMatchLabel(word)}
                </button>
              );
            })}
          </div>
          {!checked ? (
            <button
              type="button"
              className="school-primary-button"
              disabled={Object.keys(matches).length !== question.images.length}
              onClick={checkMatch}
            >
              Проверить
            </button>
          ) : null}
        </div>
      ) : null}

      {question.mechanic === "sequence" ? (
        <div className="g3-sequence">
          <div className="g3-sequence__main">
            <p className="g3-sequence__question">{question.question}</p>
            <div className="g3-room">
              <Image
                src={question.image}
                alt={question.imageAlt}
                fill
                unoptimized
                sizes="(max-width: 760px) 92vw, 58vw"
              />
              {question.spots.map((spot) => (
                <button
                  type="button"
                  key={spot.id}
                  className={`g3-room__spot ${
                    sequence.includes(spot.id) ? "is-done" : ""
                  }`}
                  style={{
                    left: `${spot.x}%`,
                    top: `${spot.y}%`,
                  }}
                  onClick={() => clickSpot(spot.id)}
                  disabled={checked}
                  aria-label={`Найти ${spot.label}`}
                >
                  <span />
                </button>
              ))}
            </div>
            {message ? <p className="g3-sequence__message">{message}</p> : null}
          </div>
          <aside className="g3-sequence__side">
            <span className="g3-kicker">Порядок</span>
            <ol>
              {question.order.map((item, index) => (
                <li
                  key={item}
                  className={`${sequence.includes(item) ? "is-done" : ""} ${
                    item === currentSequenceTarget ? "is-current" : ""
                  }`}
                >
                  <span>{sequence.includes(item) ? "✓" : index + 1}</span>
                  {item}
                </li>
              ))}
            </ol>
          </aside>
        </div>
      ) : null}

      {question.mechanic === "fill" ? (
        <div className="g3-fill">
          <span className="g3-kicker">Заполни пропуски</span>
          <h1>{question.question}</h1>
          <div className="g3-fill__text">
            {question.parts.map((part, index) => (
              <span key={`${part}-${index}`}>
                {part}
                {index < question.blanks.length ? (
                  <span className="g3-blank">
                    <button
                      type="button"
                      className={`g3-blank__trigger ${
                        fill[index] ? "has-value" : ""
                      }`}
                      onClick={() =>
                        !checked &&
                        setOpenBlank((current) =>
                          current === index ? null : index,
                        )
                      }
                      disabled={checked}
                      aria-expanded={openBlank === index}
                      aria-label={`Пропуск ${index + 1}`}
                    >
                      {fill[index] || "Выбери"}
                      <span className="g3-blank__chevron" aria-hidden="true" />
                    </button>
                    {openBlank === index && !checked ? (
                      <span className="g3-blank__menu" role="listbox">
                        {question.blanks[index].options.map((option) => (
                          <button
                            type="button"
                            key={option}
                            className={
                              fill[index] === option ? "is-selected" : ""
                            }
                            onClick={() => {
                              const next = [...fill];
                              next[index] = option;
                              setFill(next);
                              setOpenBlank(null);
                            }}
                            role="option"
                            aria-selected={fill[index] === option}
                          >
                            {option}
                          </button>
                        ))}
                      </span>
                    ) : null}
                  </span>
                ) : null}
              </span>
            ))}
          </div>
          {!checked ? (
            <button
              type="button"
              className="school-primary-button"
              disabled={fill.filter(Boolean).length !== question.blanks.length}
              onClick={checkFill}
            >
              Проверить
            </button>
          ) : null}
        </div>
      ) : null}

      {hintButton}
      {hint && question.hint ? <p className="school-hint">{question.hint}</p> : null}

      {checked ? (
        <div className={`g3-feedback ${correct ? "is-correct" : "is-gentle"}`}>
          <div className="g3-feedback__head">
            <strong>{correct ? "Хорошая работа." : "Почти получилось."}</strong>
            <span>{correct ? "Верно" : "Разберём вместе"}</span>
          </div>
          {!correct ? (
            <p className="g3-feedback__correction">
              {question.mechanic === "choice" ||
              question.mechanic === "image-choice" ||
              question.mechanic === "reading"
                ? `Правильный ответ: ${question.correct}`
                : question.mechanic === "fill"
                  ? `Правильно: ${question.blanks.map((item) => item.correct).join(" · ")}`
                  : "Правильный ответ уже отмечен на карточках."}
            </p>
          ) : null}
          <p className="g3-feedback__explanation">{question.explanation}</p>
        </div>
      ) : null}

      {checked ? (
        <button type="button" className="school-primary-button" onClick={onNext}>
          {isLast ? "Показать результат" : "Дальше"}
        </button>
      ) : null}
    </div>
  );
}

function ResultScreen({
  score,
  answers,
  onRestart,
}: {
  score: number;
  answers: Record<number, boolean>;
  onRestart: () => void;
}) {
  const level =
    score >= 17
      ? {
          title: "Отличная работа!",
          text: "Ты уверенно справляешься с заданиями по английскому для 3 класса.",
          className: "is-high",
        }
      : score >= 12
        ? {
            title: "Хороший результат!",
            text: "Ты уже многое знаешь. Посмотри, какие темы стоит немного повторить.",
            className: "is-mid",
          }
        : {
            title: "Хорошее начало!",
            text: "Ошибки помогают понять, что тренировать. Попробуй ещё раз после повторения тем.",
            className: "is-low",
          };

  const blocks = ([1, 2, 3, 4, 5] as Block[]).map((block) => {
    const items = QUESTIONS.filter((item) => item.block === block);
    return {
      block,
      correct: items.filter((item) => answers[item.id]).length,
      total: items.length,
    };
  });
  const weakBlocks = blocks.filter((item) => item.correct < 3);
  const wrong = QUESTIONS.filter((item) => !answers[item.id]);
  const lessonTopics = Array.from(
    new Set(
      wrong
        .map((item) => CATEGORY_LESSON_TOPIC[item.category])
        .filter((topic): topic is string => Boolean(topic)),
    ),
  );
  const recommendedLessons = lessonTopics.flatMap((topic) => {
    const lesson = LESSON_BY_TOPIC.get(topic);
    return lesson ? [lesson] : [];
  });

  return (
    <section className="school-test-page school-test-page--grade3">
      <div className="school-test-decor" aria-hidden="true">
        <span className="school-star school-star--one" />
        <span className="school-dot school-dot--two" />
      </div>
      <div className="school-test-shell">
        <div className={`g3-result ${level.className}`}>
          <div className="g3-result__header">
            <span className="school-test-eyebrow">Тест завершён</span>
            <h1>{level.title}</h1>
            <p>{level.text}</p>
          </div>
          <div className="g3-result__score">
            <strong>{score}</strong>
            <span>из 20 правильных</span>
          </div>

          <div className="g3-result__blocks">
            {blocks.map(({ block, correct, total }) => (
              <div className="g3-result__block" key={block}>
                <div>
                  <span>Блок {block}</span>
                  <strong>{BLOCKS[block].title}</strong>
                </div>
                <div className={correct >= 3 ? "is-passed" : "is-practice"}>
                  {correct} / {total}
                  <small>{correct >= 3 ? "Тема усвоена" : "Стоит повторить"}</small>
                </div>
              </div>
            ))}
          </div>

          <div className="g3-result__advice">
            <strong>Что повторить</strong>
            {weakBlocks.length ? (
              weakBlocks.map(({ block }) => (
                <p key={block}>
                  <b>Блок {block}:</b> {BLOCKS[block].advice}
                </p>
              ))
            ) : (
              <p>Все пять блоков получились. Можно двигаться дальше!</p>
            )}
          </div>

          {wrong.length ? (
            <div className="g3-result__review">
              <strong>Разбор ошибок</strong>
              {wrong.map((question) => (
                <div className="g3-result__review-item" key={question.id}>
                  <span>Вопрос {question.id}</span>
                  <p>{question.explanation}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="g3-result__perfect">
              Все ответы верные. Отличная внимательность!
            </p>
          )}

          {recommendedLessons.length ? (
            <div className="g3-result__lessons">
              <strong>Хочешь закрепить темы?</strong>
              <p>
                У нас есть короткие интерактивные уроки по темам, где были
                ошибки. Выбери тот, который хочется разобрать спокойно.
              </p>
              <div className="g3-result__lesson-grid">
                {recommendedLessons.map((lesson) => (
                  <Link
                    href={`/lesson/${lesson.topic}?context=library`}
                    className="g3-lesson-card"
                    key={lesson.topic}
                  >
                    <span>Уровень {lesson.level}</span>
                    <strong>{lesson.title}</strong>
                    <small>Открыть урок →</small>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}

          <div className="g3-result__actions">
            <button type="button" className="school-primary-button" onClick={onRestart}>
              Пройти ещё раз
            </button>
            <Link href="/learning" className="school-secondary-button">
              Перейти к урокам
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
