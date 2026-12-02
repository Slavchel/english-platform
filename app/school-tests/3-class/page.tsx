import type { Metadata } from "next";

import SchoolTest3 from "./SchoolTest3";
import "../2-class/school-test.css";
import "./grade3.css";

export const metadata: Metadata = {
  title: "Английский 3 класс — школьный тест NeoLeng",
  description:
    "Интерактивный тест по английскому языку для третьего класса: семья, распорядок дня, увлечения, животные, дом, школа, еда и окружающий мир.",
};

export default function SchoolTest3Page() {
  return <SchoolTest3 />;
}
