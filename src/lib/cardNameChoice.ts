import newStandardLands from "@/data/newStandardLands.json";
import { i18n } from "@/i18n/i18n";
import { basicLandName } from "@/lib/cardTerms";
import { displayCardName } from "@/lib/displayCardNames";

/** The title the engine gives the prompt that names a card. */
export const NAME_A_CARD_TITLE = "Name a card";

const LAND_NAMES: Partial<Record<string, string>> = newStandardLands;

export interface CardNameChoice {
  label: string;
  /** The English name, when the label is not already that. */
  englishName?: string;
}

export function cardNameChoice(name: string): CardNameChoice {
  if (i18n.locale !== "ja") return { label: name };
  const label = basicLandName(name) ?? LAND_NAMES[name] ?? displayCardName(name);
  return label === name ? { label } : { label, englishName: name };
}

/** Names whose Japanese printing has to come from the card store. */
export function unlistedCardNames(names: readonly string[]): string[] {
  return i18n.locale === "ja" ? names.filter((name) => !(name in LAND_NAMES)) : [];
}

/** Hiragana finds katakana, and neither case, accents, spaces nor punctuation have to match. */
function searchKey(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (kana) => String.fromCharCode(kana.charCodeAt(0) - 0x60))
    .replace(/[^\p{L}\p{N}ー]/gu, "");
}

export function cardNameMatcher(query: string): (choice: CardNameChoice) => boolean {
  // An input method shows the kana being typed as a trailing Latin letter.
  const words = query
    .split(/\s+/)
    .map((word) => searchKey(word).replace(/(?<=[ぁ-ゖー一-龠])[a-z]+$/, ""))
    .filter(Boolean);
  return ({ label, englishName }) => {
    const keys = [searchKey(label), searchKey(englishName ?? "")];
    return words.every((word) => keys.some((key) => key.includes(word)));
  };
}

const collator = new Intl.Collator("ja");

export function compareCardNames(left: CardNameChoice, right: CardNameChoice): number {
  return collator.compare(left.label, right.label);
}
