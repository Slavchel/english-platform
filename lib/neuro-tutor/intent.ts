const EXPLICIT_ANALYSIS =
  /(?:проанализируй|проанализировать|разбери|разбор|анализ|посмотри результаты|посмотреть результаты)/iu;
const SHORT_CONSENT =
  /^(?:да|давай|хочу|конечно|согласен|согласна|ок|ok|okay|yes)[\s!.,?]*$/iu;

export function isAnalysisRequest(text: string): boolean {
  const value = text.trim();
  if (EXPLICIT_ANALYSIS.test(value)) return true;
  return SHORT_CONSENT.test(value);
}
