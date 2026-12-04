import type { Metadata } from "next";

import SchoolTest from "./SchoolTest";
import "./school-test.css";

export const metadata: Metadata = {
  title: "Английский 2 класс — школьный тест NeoLeng",
  description:
    "Добрый интерактивный тест по английскому языку для второго класса: алфавит, животные, can/can't, to be, притяжательные местоимения и предлоги места.",
};

export default function SchoolTestPage() {
  return <SchoolTest />;
}
