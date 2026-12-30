const KEYWORD_LABEL_MAX_LEN = 14;
/** Script names such as ETBReplacement, which stand for rules text rather than a printed keyword. */
const ENGINE_NAME = /[a-z][A-Z]|[A-Z]{2}[a-z]/;

/** A saga shows its chapters as pips. */
const SHOWN_ELSEWHERE = "Chapter";

export function isVisibleBattlefieldKeyword(keyword: string): boolean {
  const label = keyword.split(":")[0]!.trim();
  return (
    label.length > 0 &&
    label.length <= KEYWORD_LABEL_MAX_LEN &&
    label !== SHOWN_ELSEWHERE &&
    !ENGINE_NAME.test(label)
  );
}

export function battlefieldKeywords(
  keywords: string[] | undefined,
  max = 4,
): { shown: string[]; hidden: number } {
  if (!keywords || keywords.length === 0) return { shown: [], hidden: 0 };
  const labels = keywords
    .filter(isVisibleBattlefieldKeyword)
    .map((keyword) => keyword.split(":")[0]!.trim());
  const unique = [...new Set(labels)];
  return { shown: unique.slice(0, max), hidden: Math.max(0, unique.length - max) };
}
