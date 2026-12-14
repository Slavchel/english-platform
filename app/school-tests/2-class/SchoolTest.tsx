"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { recordLearningEventClient } from "@/lib/learning/client";
import { LESSON_CATALOG } from "@/lib/lessons/catalog";
import { shuffleWithSeedDifferent } from "@/lib/lessons/shuffle";

type Block = 1 | 2 | 3;
type Mechanic = "choice" | "build" | "error" | "match" | "truefalse" | "odd";

type MatchImage = {
  id: string;
  src: string;
  alt: string;
  answer: string;
};

type Question =
  | {
      id: number;
      mechanic: "choice";
      block: Block;
      question: string;
      options: string[];
      correct: string;
      image?: string;
      instruction?: string;
      hint?: string;
    }
  | {
      id: number;
      mechanic: "build";
      block: Block;
      words: string[];
      correct: string;
      image?: string;
      hint?: string;
    }
  | {
      id: number;
      mechanic: "error";
      block: Block;
      sentence: string;
      wrongWord: string;
      correctSentence: string;
      hint?: string;
    }
  | {
      id: number;
      mechanic: "match";
      block: Block;
      images: MatchImage[];
      words: string[];
      hint?: string;
    }
  | {
      id: number;
      mechanic: "truefalse";
      block: Block;
      statement: string;
      correct: boolean;
      image: string;
      hint?: string;
    }
  | {
      id: number;
      mechanic: "odd";
      block: Block;
      words: string[];
      correct: string;
      hint?: string;
    };

const BLOCKS: Record<Block, string> = {
  1: "Алфавит и базовые слова",
  2: "Животные и can / can't",
  3: "To be, местоимения и предлоги",
};

type Category =
  | "alphabet"
  | "animals"
  | "can"
  | "word-order"
  | "plural"
  | "to-be"
  | "possessives"
  | "toys"
  | "prepositions";

type ResponseSnapshot = {
  selected: string | number | null;
  buildPicked: Array<{ word: string; index: number }>;
  matches: Record<string, string>;
  checked: boolean;
  correct: boolean;
};

const QUESTION_META: Record<
  number,
  { category: Category; explanation: string }
> = {
  1: {
    category: "toys",
    explanation:
      "teddy bear — мишка, ball — мяч, doll — кукла. Названия игрушек по-английски.",
  },
  2: {
    category: "can",
    explanation:
      "A frog can jump — лягушка умеет прыгать. После can ставим глагол без to и без -s.",
  },
  3: {
    category: "to-be",
    explanation:
      "С I используем am: I am a pupil. Запомни: I am, he/she/it is, you/we/they are.",
  },
  4: {
    category: "alphabet",
    explanation: "В английском алфавите после B идёт C.",
  },
  5: {
    category: "prepositions",
    explanation:
      "The cat is in the box — кошка в коробке. In означает «внутри», on — «на», under — «под».",
  },
  6: {
    category: "can",
    explanation:
      "После can глагол остаётся в начальной форме: A horse can run.",
  },
  7: {
    category: "word-order",
    explanation:
      "Порядок: It + is + a + red + ball. Цвет ставим перед предметом.",
  },
  8: {
    category: "can",
    explanation:
      "После can нельзя добавлять -s: правильно A bird can fly.",
  },
  9: {
    category: "to-be",
    explanation:
      "С they используем are: They are my friends. I am, he/she/it is, you/we/they are.",
  },
  10: {
    category: "plural",
    explanation:
      "После two предметов больше одного: two cats. К cat добавляем -s.",
  },
  11: {
    category: "animals",
    explanation:
      "cat — кошка, dog — собака, fish — рыба. Названия животных по-английски.",
  },
  12: {
    category: "possessives",
    explanation:
      "Her name is Anna — «её зовут Анна». Для she используем her: my, your, his, her, its, our, their.",
  },
  13: {
    category: "can",
    explanation:
      "The fish can swim — рыба умеет плавать. После can используем swim.",
  },
  14: {
    category: "prepositions",
    explanation:
      "На картинке мишка на полке: on the shelf. On the table означало бы «на столе».",
  },
  15: {
    category: "animals",
    explanation:
      "Table — это предмет, а duck, fox и horse — животные. Поэтому table лишнее.",
  },
};

const CATEGORY_ADVICE: Record<Category, string> = {
  alphabet:
    "Повтори алфавит: называй буквы по порядку и находи соседние буквы.",
  animals:
    "Повтори названия животных: cat, dog, fish, frog, duck, fox, horse. Называй их по-английски.",
  can:
    "Потренируй can / can't: после can глагол стоит без to и без -s. Например, A bird can fly.",
  "word-order":
    "Повтори порядок слов: кто + что делает + что/какой. В простом предложении цвет стоит перед предметом.",
  plural:
    "Повтори множественное число: если предметов несколько, чаще всего добавляем -s: cat → cats.",
  "to-be":
    "Потренируй to be: I am, he/she/it is, you/we/they are. Например, I am a pupil. They are friends.",
  possessives:
    "Повтори притяжательные местоимения: my, your, his, her, its, our, their. Они показывают, кому принадлежит предмет.",
  toys:
    "Повтори названия игрушек: teddy bear, ball, doll, robot, car, kite.",
  prepositions:
    "Повтори предлоги места: in — внутри, on — на поверхности, under — под предметом.",
};

const CATEGORY_LESSON_TOPIC: Record<Category, string> = {
  alphabet: "articles_a_an_the",
  animals: "modals_of_ability",
  can: "modals_of_ability",
  "word-order": "to_be_am_is_are",
  plural: "articles_a_an_the",
  "to-be": "to_be_am_is_are",
  possessives: "possessives",
  toys: "articles_a_an_the",
  prepositions: "prepositions_of_place",
};

const LESSON_BY_TOPIC = new Map(
  LESSON_CATALOG.map((lesson) => [lesson.topic, lesson]),
);

const QUESTIONS: Question[] = [
  {
    id: 1,
    mechanic: "match",
    block: 1,
    images: [
      {
        id: "bear",
        src: "/school-tests/2-class/toys_match_bear.png",
        alt: "Мишка",
        answer: "teddy bear",
      },
      {
        id: "ball",
        src: "/school-tests/2-class/toys_match_ball.png",
        alt: "Мяч",
        answer: "ball",
      },
      {
        id: "doll",
        src: "/school-tests/2-class/toys_match_doll.png",
        alt: "Кукла",
        answer: "doll",
      },
    ],
    words: ["teddy bear", "ball", "doll"],
  },
  {
    id: 2,
    mechanic: "choice",
    block: 2,
    question: "A frog can ___.",
    options: ["fly", "jump", "read"],
    correct: "jump",
    image: "/school-tests/2-class/frog.png",
  },
  {
    id: 3,
    mechanic: "choice",
    block: 3,
    question: "I ___ a pupil.",
    options: ["am", "is", "are"],
    correct: "am",
    hint: "С I используем am. Сравни: I am, he is, they are.",
  },
  {
    id: 4,
    mechanic: "choice",
    block: 1,
    question: "Какая буква идёт после B?",
    options: ["A", "C", "D"],
    correct: "C",
  },
  {
    id: 5,
    mechanic: "choice",
    block: 3,
    question: "The cat is ___ the box.",
    options: ["in", "on", "under"],
    correct: "in",
    image: "/school-tests/2-class/cat-in-box.png",
    instruction: "Посмотри на картинку и заполни пропуск.",
    hint: "In — внутри коробки. On — на коробке, under — под коробкой.",
  },
  {
    id: 6,
    mechanic: "build",
    block: 2,
    words: ["A", "horse", "can", "run"],
    correct: "A horse can run.",
    image: "/school-tests/2-class/horse.png",
  },
  {
    id: 7,
    mechanic: "build",
    block: 1,
    words: ["It", "is", "a", "red", "ball"],
    correct: "It is a red ball.",
    image: "/school-tests/2-class/red-ball.png",
    hint: "Найди слова, которые называют цвет и предмет. Подумай, в каком порядке они стоят в английском предложении.",
  },
  {
    id: 8,
    mechanic: "error",
    block: 2,
    sentence: "A bird cans fly.",
    wrongWord: "cans",
    correctSentence: "A bird can fly.",
    hint: "Вспомни, какое слово используется, когда говорим, что кто-то умеет что-то делать.",
  },
  {
    id: 9,
    mechanic: "error",
    block: 3,
    sentence: "They is my friends.",
    wrongWord: "is",
    correctSentence: "They are my friends.",
    hint: "С they используем are. Найди форму глагола to be, которая подходит к They.",
  },
  {
    id: 10,
    mechanic: "error",
    block: 1,
    sentence: "I see two cat.",
    wrongWord: "cat",
    correctSentence: "I see two cats.",
  },
  {
    id: 11,
    mechanic: "match",
    block: 1,
    images: [
      {
        id: "cat",
        src: "/school-tests/2-class/cat.png",
        alt: "Кошка",
        answer: "cat",
      },
      {
        id: "dog",
        src: "/school-tests/2-class/animals_match_dog.png",
        alt: "Собака",
        answer: "dog",
      },
      {
        id: "fish",
        src: "/school-tests/2-class/animals_match_fish.png",
        alt: "Рыба",
        answer: "fish",
      },
    ],
    words: ["cat", "dog", "fish"],
  },
  {
    id: 12,
    mechanic: "choice",
    block: 3,
    question: "This is my sister. ___ name is Anna.",
    options: ["His", "Her", "Their"],
    correct: "Her",
    hint: "Sister — она. Значит, выбираем притяжательное местоимение для she.",
  },
  {
    id: 13,
    mechanic: "truefalse",
    block: 2,
    statement: "The fish can swim.",
    correct: true,
    image: "/school-tests/2-class/fish_swim.png",
  },
  {
    id: 14,
    mechanic: "truefalse",
    block: 3,
    statement: "The teddy bear is on the table.",
    correct: false,
    image: "/school-tests/2-class/bear_on_shelf.png",
  },
  {
    id: 15,
    mechanic: "odd",
    block: 2,
    words: ["duck", "fox", "table", "horse"],
    correct: "table",
  },
];

function normalize(value: string) {
  return value
    .toLowerCase()
    .replace(/[.!?]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function buildQuestionOrder(seed: string): Question[] {
  return ([1, 2, 3] as Block[]).flatMap((block) =>
    shuffleWithSeedDifferent(
      QUESTIONS.filter((question) => question.block === block),
      `school-2-block-${block}-${seed}`,
    ),
  );
}

function imageUrlsFor(question: Question): string[] {
  if (question.mechanic === "choice" && question.image) {
    return [question.image];
  }
  if (question.mechanic === "build" && question.image) {
    return [question.image];
  }
  if (question.mechanic === "match") {
    return question.images.map((image) => image.src);
  }
  if (question.mechanic === "truefalse") {
    return [question.image];
  }
  return [];
}

function shuffleWords(words: readonly string[], seed: string) {
  return shuffleWithSeedDifferent(
    words.map((word, index) => ({ word, index })),
    seed,
  );
}

function QuestionImage({
  src,
  alt,
  className = "",
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  return (
    <div className={`school-test-image ${className}`}>
      <Image src={src} alt={alt} fill sizes="(max-width: 700px) 90vw, 420px" unoptimized />
    </div>
  );
}

function QuestionView({
  question,
  number,
  onComplete,
  onNext,
  onBack,
  initialResponse,
  isLast,
}: {
  question: Question;
  number: number;
  onComplete: (correct: boolean, response: ResponseSnapshot) => void;
  onNext: () => void;
  onBack?: () => void;
  initialResponse?: ResponseSnapshot;
  isLast: boolean;
}) {
  const [selected, setSelected] = useState<string | number | null>(
    initialResponse?.selected ?? null,
  );
  const [showHint, setShowHint] = useState(false);
  const [checked, setChecked] = useState(initialResponse?.checked ?? false);
  const [correct, setCorrect] = useState(initialResponse?.correct ?? false);
  const [buildPicked, setBuildPicked] = useState<
    Array<{ word: string; index: number }>
  >(initialResponse?.buildPicked ?? []);
  const [matchImage, setMatchImage] = useState<string | null>(null);
  const [matches, setMatches] = useState<Record<string, string>>(
    initialResponse?.matches ?? {},
  );

  const availableWords = useMemo(
    () =>
      question.mechanic === "build"
        ? shuffleWords(question.words, `school-build-${question.id}`)
        : [],
    [question],
  );

  const matchWords = useMemo(
    () =>
      question.mechanic === "match"
        ? shuffleWithSeedDifferent(
            question.words,
            `school-match-${question.id}`,
          )
        : [],
    [question],
  );

  const lockAnswer = (
    value: boolean,
    extra: Partial<ResponseSnapshot> = {},
  ) => {
    const response: ResponseSnapshot = {
      selected,
      buildPicked,
      matches,
      checked: true,
      correct: value,
      ...extra,
    };
    setChecked(true);
    setCorrect(value);
    onComplete(value, response);
  };

  const checkChoice = () => {
    if (question.mechanic !== "choice" || selected === null) return;
    lockAnswer(selected === question.correct);
  };

  const checkBuild = () => {
    if (question.mechanic !== "build") return;
    const sentence = buildPicked.map((item) => item.word).join(" ");
    lockAnswer(normalize(sentence) === normalize(question.correct));
  };

  const skipBuild = () => {
    if (question.mechanic !== "build") return;
    lockAnswer(false, { buildPicked: [], selected: null });
    onNext();
  };

  const checkError = () => {
    if (question.mechanic !== "error" || typeof selected !== "number") return;
    const word = question.sentence.split(/\s+/)[selected];
    lockAnswer(normalize(word) === normalize(question.wrongWord));
  };

  const checkTrueFalse = (value: boolean) => {
    if (question.mechanic !== "truefalse") return;
    setSelected(value ? "true" : "false");
    lockAnswer(value === question.correct, {
      selected: value ? "true" : "false",
    });
  };

  const checkOdd = () => {
    if (question.mechanic !== "odd" || typeof selected !== "number") return;
    lockAnswer(question.words[selected] === question.correct);
  };

  const checkMatch = () => {
    if (question.mechanic !== "match") return;
    const allCorrect = question.images.every(
      (image) => matches[image.id] === image.answer,
    );
    lockAnswer(allCorrect, { matches });
  };

  const chooseMatchImage = (id: string) => {
    if (checked) return;
    setMatchImage(id);
  };

  const chooseMatchWord = (word: string) => {
    if (checked || !matchImage || question.mechanic !== "match") return;
    const image = question.images.find((item) => item.id === matchImage);
    if (!image) return;

    const nextMatches = { ...matches, [image.id]: word };
    setMatches(nextMatches);
    setMatchImage(null);
  };

  const hintButton =
    question.hint && !checked ? (
      <button
        type="button"
        className="school-hint-button"
        onClick={() => setShowHint((value) => !value)}
      >
        {showHint ? "Скрыть подсказку" : "Подсказка"}
      </button>
    ) : null;

  return (
    <div className="school-question" key={question.id}>
      <div className="school-question__top">
        <div className="school-question__top-left">
          {onBack ? (
            <button
              type="button"
              className="school-back-button"
              onClick={onBack}
            >
              ← Назад
            </button>
          ) : null}
          <span className="school-question__badge">
            Вопрос {number} из 15
          </span>
        </div>
        <span className="school-block-label">{BLOCKS[question.block]}</span>
      </div>

      {question.mechanic === "choice" ? (
        <>
          {question.instruction ? (
            <p className="school-instruction">{question.instruction}</p>
          ) : null}
          <h2>{question.question}</h2>
          {question.image ? (
            <QuestionImage src={question.image} alt="Иллюстрация к вопросу" />
          ) : null}
          <div className="school-choice-grid">
            {question.options.map((option, index) => {
              const selectedOption = selected === option;
              const isCorrectOption = option === question.correct;
              return (
                <button
                  type="button"
                  key={option}
                  className={`school-choice ${selectedOption ? "is-selected" : ""} ${
                    checked && isCorrectOption ? "is-correct" : ""
                  }`}
                  onClick={() => !checked && setSelected(option)}
                  disabled={checked}
                >
                  <span className="school-choice__letter">
                    {String.fromCharCode(65 + index)}
                  </span>
                  <span>{option}</span>
                </button>
              );
            })}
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
        </>
      ) : null}

      {question.mechanic === "build" ? (
        <>
          <h2>Собери предложение</h2>
          {question.image ? (
            <QuestionImage
              src={question.image}
              alt="Иллюстрация к предложению"
            />
          ) : null}
          <div className="school-build-answer">
            {buildPicked.length === 0 ? (
              <span className="school-build-placeholder">
                Нажимай на слова внизу
              </span>
            ) : (
              buildPicked.map((item) => (
                <button
                  type="button"
                  key={`${item.word}-${item.index}`}
                  className="school-word-chip is-picked"
                  onClick={() => {
                    if (checked) return;
                    setBuildPicked((current) =>
                      current.filter((entry) => entry.index !== item.index),
                    );
                  }}
                >
                  {item.word}
                </button>
              ))
            )}
          </div>
          <div className="school-word-bank">
            {availableWords.map((item) => {
              const used = buildPicked.some((entry) => entry.index === item.index);
              return (
                <button
                  type="button"
                  key={`${item.word}-${item.index}`}
                  className={`school-word-chip ${used ? "is-used" : ""}`}
                  disabled={used || checked}
                  onClick={() => setBuildPicked((current) => [...current, item])}
                >
                  {item.word}
                </button>
              );
            })}
          </div>
          {!checked ? (
            <div className="school-build-actions">
              <button
                type="button"
                className="school-reset-button"
                disabled={buildPicked.length === 0}
                onClick={() => setBuildPicked([])}
              >
                Сбросить
              </button>
              <button
                type="button"
                className="school-skip-button"
                onClick={skipBuild}
              >
                Пропустить
              </button>
              <button
                type="button"
                className="school-primary-button"
                disabled={buildPicked.length !== question.words.length}
                onClick={checkBuild}
              >
                Проверить
              </button>
            </div>
          ) : null}
        </>
      ) : null}

      {question.mechanic === "error" ? (
        <>
          <h2>Найди слово с ошибкой</h2>
          <p className="school-instruction">
            Нажми на слово, которое нужно исправить. Попытка одна.
          </p>
          <div className="school-error-sentence">
            {question.sentence.split(/\s+/).map((word, index) => (
              <button
                type="button"
                key={`${word}-${index}`}
                className={`school-error-word ${
                  selected === index ? "is-selected" : ""
                } ${checked && normalize(word) === normalize(question.wrongWord) ? "is-correct" : ""}`}
                onClick={() => !checked && setSelected(index)}
                disabled={checked}
              >
                {word}
              </button>
            ))}
          </div>
          {!checked ? (
            <button
              type="button"
              className="school-primary-button"
              disabled={typeof selected !== "number"}
              onClick={checkError}
            >
              Проверить
            </button>
          ) : null}
        </>
      ) : null}

      {question.mechanic === "match" ? (
        <>
          <h2>Соедини картинки и слова</h2>
          <p className="school-instruction">
            Сначала выбери картинку, затем подходящее слово.
          </p>
          <div className="school-match-grid">
            <div className="school-match-images">
              {question.images.map((image) => {
                const paired = Boolean(matches[image.id]);
                const isCorrectPair =
                  checked && matches[image.id] === image.answer;
                const isWrongPair = checked && paired && !isCorrectPair;
                return (
                  <button
                    type="button"
                    key={image.id}
                    className={`school-match-image ${
                      matchImage === image.id ? "is-selected" : ""
                    } ${paired ? "is-paired" : ""} ${
                      isCorrectPair ? "is-correct" : ""
                    } ${isWrongPair ? "is-wrong" : ""}`}
                    onClick={() => chooseMatchImage(image.id)}
                    disabled={checked}
                  >
                    <QuestionImage
                      src={image.src}
                      alt={image.alt}
                      className="school-match-image__picture"
                    />
                    {checked && isCorrectPair ? (
                      <span className="school-match-check" aria-hidden="true">
                        ✓
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
            <div className="school-match-words">
              {matchWords.map((word) => {
                const paired = Object.values(matches).includes(word);
                return (
                  <button
                    type="button"
                    key={word}
                    className={`school-match-word ${
                      paired ? "is-paired" : ""
                    }`}
                    onClick={() => chooseMatchWord(word)}
                    disabled={paired || checked || !matchImage}
                  >
                    {word}
                  </button>
                );
              })}
            </div>
          </div>
          {!checked ? (
            <button
              type="button"
              className="school-primary-button"
              disabled={
                Object.keys(matches).length !== question.images.length
              }
              onClick={checkMatch}
            >
              Проверить
            </button>
          ) : null}
        </>
      ) : null}

      {question.mechanic === "truefalse" ? (
        <>
          <h2>Это правда?</h2>
          <QuestionImage src={question.image} alt="Иллюстрация к утверждению" />
          <p className="school-tf-statement">{question.statement}</p>
          <div className="school-truefalse">
            <button
              type="button"
              className={`school-tf-button school-tf-button--true ${
                selected === "true" ? "is-selected" : ""
              }`}
              onClick={() => !checked && checkTrueFalse(true)}
              disabled={checked}
            >
              <span aria-hidden="true">✓</span> True
            </button>
            <button
              type="button"
              className={`school-tf-button school-tf-button--false ${
                selected === "false" ? "is-selected" : ""
              }`}
              onClick={() => !checked && checkTrueFalse(false)}
              disabled={checked}
            >
              <span aria-hidden="true">×</span> False
            </button>
          </div>
        </>
      ) : null}

      {question.mechanic === "odd" ? (
        <>
          <h2>Какое слово лишнее?</h2>
          <div className="school-odd-grid">
            {question.words.map((word, index) => (
              <button
                type="button"
                key={word}
                className={`school-odd-word ${
                  selected === index ? "is-selected" : ""
                } ${checked && word === question.correct ? "is-correct" : ""}`}
                onClick={() => !checked && setSelected(index)}
                disabled={checked}
              >
                {word}
              </button>
            ))}
          </div>
          {!checked ? (
            <button
              type="button"
              className="school-primary-button"
              disabled={typeof selected !== "number"}
              onClick={checkOdd}
            >
              Проверить
            </button>
          ) : null}
        </>
      ) : null}

      {hintButton}
      {showHint && question.hint ? (
        <p className="school-hint">{question.hint}</p>
      ) : null}

      {checked ? (
        <div
          className={`school-feedback ${
            correct ? "school-feedback--correct" : "school-feedback--gentle"
          }`}
        >
          <strong>{correct ? "Отлично! Всё верно." : "Почти получилось!"}</strong>
          {!correct ? (
            <>
              <p>
                {question.mechanic === "error"
                  ? `Правильно так: ${question.correctSentence}`
                  : question.mechanic === "build"
                    ? `Правильно так: ${question.correct}`
                    : "Ничего страшного — сейчас разберёмся."}
              </p>
              <p className="school-explanation">
                {QUESTION_META[question.id].explanation}
              </p>
            </>
          ) : (
            <p>Ты справился. Можно двигаться дальше.</p>
          )}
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

export default function SchoolTest() {
  const [started, setStarted] = useState(false);
  const [questionOrder, setQuestionOrder] = useState<Question[]>(() =>
    buildQuestionOrder("initial"),
  );
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, boolean>>({});
  const [responses, setResponses] = useState<
    Record<number, ResponseSnapshot>
  >({});
  const [finished, setFinished] = useState(false);

  const beginTest = () => {
    setQuestionOrder(buildQuestionOrder(String(Date.now())));
    setIndex(0);
    setStarted(true);
  };

  const question = questionOrder[index];
  const score = Object.values(answers).filter(Boolean).length;
  const progressPercent = ((index + 1) / questionOrder.length) * 100;

  useEffect(() => {
    if (!started) return;

    const urls = Array.from(
      new Set(questionOrder.slice(index, index + 5).flatMap(imageUrlsFor)),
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
  }, [index, questionOrder, started]);

  const complete = (correct: boolean, response: ResponseSnapshot) => {
    if (answers[question.id] !== undefined) return;

    void recordLearningEventClient({
      source: "school_test",
      topic: QUESTION_META[question.id].category,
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
    if (index === questionOrder.length - 1) {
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
      <section className="school-test-page">
        <div className="school-test-decor" aria-hidden="true">
          <span className="school-cloud school-cloud--one" />
          <span className="school-cloud school-cloud--two" />
          <span className="school-star school-star--one">★</span>
          <span className="school-star school-star--two">★</span>
          <span className="school-dot school-dot--one" />
          <span className="school-dot school-dot--two" />
        </div>
        <div className="school-test-shell">
          <div className="school-test-hero">
            <div className="school-test-hero__copy">
              <p className="school-test-eyebrow">NeoLeng · школьные тесты</p>
              <h1>Английский 2 класс</h1>
              <p>
                Давай проверим, что ты уже знаешь! Тебя ждут короткие задания про
                алфавит, игрушки, животных, can и грамматику: to be, местоимения и предлоги.
              </p>
              <div className="school-hero-meta">
                <span>15 заданий</span>
                <span>3 блока</span>
                <span>5–7 минут</span>
              </div>
              <button
                type="button"
                className="school-start-button"
                onClick={beginTest}
              >
                Начать!
              </button>
            </div>
            <div className="school-hero-illustration">
              <Image
                src="/school-tests/2-class/frog.png"
                alt="Весёлая лягушка"
                width={1402}
                height={1122}
                priority
              />
              <span className="school-hero-bubble">Let&apos;s go!</span>
            </div>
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
    <section className="school-test-page">
      <div className="school-test-decor" aria-hidden="true">
        <span className="school-cloud school-cloud--one" />
        <span className="school-cloud school-cloud--two" />
        <span className="school-star school-star--one">★</span>
      </div>
      <div className="school-test-shell">
        <div className="school-test-progress-head">
          <Link href="/" className="school-back-link">
            ← На главную
          </Link>
          <span>
            Вопрос {index + 1} из {questionOrder.length}
          </span>
        </div>
        <div className="school-progress" aria-label="Прогресс теста">
          <span
            className="school-progress__fill"
            style={{ width: `${progressPercent}%` }}
          />
          <span
            className="school-progress__marker"
            style={{ left: `${progressPercent}%` }}
            aria-hidden="true"
          />
        </div>
        <div className="school-progress-dots" aria-hidden="true">
          {questionOrder.map((item, dotIndex) => (
            <span
              key={item.id}
              className={`${dotIndex < index ? "is-done" : ""} ${
                dotIndex === index ? "is-current" : ""
              }`}
            />
          ))}
        </div>
        <QuestionView
          key={question.id}
          question={question}
          number={index + 1}
          onComplete={complete}
          onNext={next}
          onBack={index > 0 ? () => setIndex((current) => current - 1) : undefined}
          initialResponse={responses[question.id]}
          isLast={index === questionOrder.length - 1}
        />
      </div>
    </section>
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
    score >= 13
      ? {
          title: "Отличный результат!",
          text: "Ты уверенно справляешься с заданиями второго класса. Здорово!",
          className: "school-result--high",
        }
      : score >= 9
        ? {
            title: "Хороший результат!",
            text: "Основные знания уже есть. Осталось повторить пару тем — и станет ещё увереннее.",
            className: "school-result--mid",
          }
        : {
            title: "Хорошее начало!",
            text: "Некоторые темы пока требуют практики. Это нормально: ошибки помогают понять, что повторить.",
            className: "school-result--low",
          };

  const blockResults = ([1, 2, 3] as Block[]).map((block) => {
    const blockQuestions = QUESTIONS.filter((item) => item.block === block);
    const correct = blockQuestions.filter((item) => answers[item.id]).length;
    return { block, correct, total: blockQuestions.length };
  });

  const weakCategories = Array.from(
    new Set(
      QUESTIONS.filter((item) => !answers[item.id]).map(
        (item) => QUESTION_META[item.id].category,
      ),
    ),
  );

  const passedBlocks = blockResults.filter((block) => block.correct >= 4);
  const weakBlocks = blockResults.filter((block) => block.correct < 4);
  const recommendedLessons = Array.from(
    new Set(
      weakCategories
        .map((category) => CATEGORY_LESSON_TOPIC[category])
        .filter((topic): topic is string => Boolean(topic)),
    ),
  ).flatMap((topic) => {
    const lesson = LESSON_BY_TOPIC.get(topic);
    return lesson ? [lesson] : [];
  });

  return (
    <section className="school-test-page">
      <div className="school-test-decor" aria-hidden="true" />
      <div className="school-test-shell">
        <div className={`school-result ${level.className}`}>
          <p className="school-test-eyebrow">Тест завершён</p>
          <h1>{level.title}</h1>
          <p className="school-result__intro">{level.text}</p>

          <div className="school-result__score">
            <strong>{score}</strong>
            <span>из 15 правильных</span>
          </div>

          <div className="school-block-results">
            {blockResults.map(({ block, correct, total }) => {
              const passed = correct >= 4;
              return (
                <div className="school-block-result" key={block}>
                  <div>
                    <span>Блок {block}</span>
                    <strong>{BLOCKS[block]}</strong>
                  </div>
                  <div className={passed ? "is-passed" : "is-practice"}>
                    {correct} / {total}
                    <small>{passed ? "Отлично" : "Стоит повторить"}</small>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="school-result__advice">
            <strong>
              {weakCategories.length
                ? "Что стоит потренировать:"
                : "Что получилось:"}
            </strong>
            {weakCategories.length ? (
              weakCategories.map((category) => (
                <p key={category}>{CATEGORY_ADVICE[category]}</p>
              ))
            ) : (
              <p>
                Ты справился со всеми темами: алфавит, игрушки, животные, can,
                to be, местоимения и предлоги. Можно двигаться к новым заданиям!
              </p>
            )}
          </div>

          <p className="school-result__note">
            {weakBlocks.length
              ? `Получилось ${passedBlocks.length} из 3 блоков. Это хороший повод повторить ${weakBlocks
                  .map((block) => `блок ${block.block}`)
                  .join(" и ")} спокойно, без спешки.`
              : "Все три блока получились. Отличная работа!"}
          </p>

          {recommendedLessons.length ? (
            <div className="school-result__lessons">
              <strong>Хочешь закрепить темы?</strong>
              <p>
                У нас есть короткие интерактивные уроки по темам, где были
                ошибки. Выбери тот, который хочется разобрать спокойно.
              </p>
              <div className="school-lesson-grid">
                {recommendedLessons.map((lesson) => (
                  <Link
                    href={`/lesson/${lesson.topic}?context=library`}
                    className="school-lesson-card"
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

          <div className="school-result__actions">
            <button
              type="button"
              className="school-primary-button"
              onClick={onRestart}
            >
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
