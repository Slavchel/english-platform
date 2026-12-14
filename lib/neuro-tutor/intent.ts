const EXPLICIT_ANALYSIS =
  /(?:проанализируй|проанализировать|разбери|разбор|анализ|посмотри результаты|посмотреть результаты)/iu;
const SHORT_CONSENT =
  /^(?:да|давай|хочу|конечно|согласен|согласна|ок|ok|okay|yes)[\s!.,?]*$/iu;

export function isExplicitAnalysisRequest(text: string): boolean {
  return EXPLICIT_ANALYSIS.test(text.trim());
}

export function isShortAnalysisConsent(text: string): boolean {
  return SHORT_CONSENT.test(text.trim());
}

export function isAnalysisRequest(text: string): boolean {
  return isExplicitAnalysisRequest(text) || isShortAnalysisConsent(text);
}
