import type { MessageDescriptor } from "@lingui/core";
import { msg } from "@lingui/core/macro";
import { i18n } from "@/i18n/i18n";

const CARD_TERMS: Record<string, MessageDescriptor> = {
  flying: msg`Flying`,
  "first strike": msg`First strike`,
  "double strike": msg`Double strike`,
  deathtouch: msg`Deathtouch`,
  defender: msg`Defender`,
  haste: msg`Haste`,
  hexproof: msg`Hexproof`,
  indestructible: msg`Indestructible`,
  lifelink: msg`Lifelink`,
  menace: msg`Menace`,
  reach: msg`Reach`,
  trample: msg`Trample`,
  vigilance: msg`Vigilance`,
  ward: msg`Ward`,
  flash: msg`Flash`,
  prowess: msg`Prowess`,
  protection: msg`Protection`,
  shroud: msg`Shroud`,
  cycling: msg`Cycling`,
  flashback: msg`Flashback`,
  kicker: msg`Kicker`,
  convoke: msg`Convoke`,
  equip: msg`Equip`,
  enchant: msg`Enchant`,
  warp: msg`Warp`,
  station: msg`Station`,
  firebending: msg`Firebending`,
  mobilize: msg`Mobilize`,
  harmonize: msg`Harmonize`,
  changeling: msg`Changeling`,
  evoke: msg`Evoke`,
  affinity: msg`Affinity`,
  crew: msg`Crew`,
  saddle: msg`Saddle`,
  mayhem: msg`Mayhem`,
  sneak: msg`Sneak`,
  morph: msg`Morph`,
  exerted: msg`Exerted`,
  bestow: msg`Bestow`,
  transformed: msg`Transformed`,
  plotted: msg`Plotted`,
  madness: msg`Madness`,
  warped: msg`Warped`,
  copy: msg`Copy`,
  token: msg`Token`,
  finality: msg`Finality`,
  quest: msg`Quest`,
  time: msg`Time`,
  charge: msg`Charge`,
  stun: msg`Stun`,
  lore: msg`Lore`,
  oil: msg`Oil`,
};

/** A keyword, status or counter as cards name it; anything else stays as the engine sent it. */
export function cardTerm(term: string): string {
  const known = CARD_TERMS[term.toLowerCase()];
  return known ? i18n._(known) : term;
}

const JA_BASIC_LANDS: Record<string, string> = {
  Plains: "平地",
  Island: "島",
  Swamp: "沼",
  Mountain: "山",
  Forest: "森",
  Wastes: "荒地",
};

export function basicLandName(name: string): string | undefined {
  return i18n.locale === "ja" ? JA_BASIC_LANDS[name] : undefined;
}
