import { basicLandName } from "@/lib/cardTerms";
import type { ScryfallCard } from "@/types/scryfall";
import { frontFaceName, scryfallDisplayName } from "@/lib/scryfall.utils";

const JA_TYPE_NAMES: Record<string, string> = {
  Basic: "基本",
  Legendary: "伝説の",
  Snow: "氷雪",
  Artifact: "アーティファクト",
  Battle: "バトル",
  Creature: "クリーチャー",
  Enchantment: "エンチャント",
  Instant: "インスタント",
  Land: "土地",
  Planeswalker: "プレインズウォーカー",
  Sorcery: "ソーサリー",
};

function faceNamed(info: ScryfallCard, name: string) {
  return info.card_faces?.find((face) => face.name === name);
}

/** The printed name of the face the engine calls `name`, which is always the English one. */
export function localizedCardName(info: ScryfallCard | null | undefined, name: string): string {
  const basic = basicLandName(name);
  if (basic) return basic;
  if (!info) return name;
  const face = faceNamed(info, name);
  if (face) return face.printed_name ?? name;
  return frontFaceName(info.name) === name ? frontFaceName(scryfallDisplayName(info)) : name;
}

/** Many Japanese printings reach Scryfall without a type line, so the card types are named here. */
export function localizedTypeLine(
  info: ScryfallCard | null | undefined,
  name: string,
  typeLine: string,
): string {
  if (info?.lang !== "ja") return typeLine;
  const source = faceNamed(info, name) ?? info;
  if (source.printed_type_line && source.type_line === typeLine) return source.printed_type_line;
  const words = typeLine.split(" — ")[0]!.split(" ");
  return words.map((word) => JA_TYPE_NAMES[word] ?? word).join("");
}
