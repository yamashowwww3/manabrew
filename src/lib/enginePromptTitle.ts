import type { MessageDescriptor } from "@lingui/core";
import { msg } from "@lingui/core/macro";
import { i18n } from "@/i18n/i18n";
import { basicLandName, cardTerm } from "@/lib/cardTerms";
import { stripUsernameTag } from "@/lib/username";

const TARGET_TITLES: Record<string, MessageDescriptor> = {
  Hostile: msg`Choose a target`,
  Friendly: msg`Choose a target`,
  Damage: msg`Choose what to damage`,
  Destroy: msg`Choose what to destroy`,
  Sacrifice: msg`Choose what to sacrifice`,
  Exile: msg`Choose what to exile`,
  Bounce: msg`Choose what to return`,
  Fetch: msg`Choose what to take`,
  Counter: msg`Choose what to counter`,
  Tap: msg`Choose what to tap`,
  Untap: msg`Choose what to untap`,
  Copy: msg`Choose what to copy`,
  Buff: msg`Choose what to strengthen`,
  Debuff: msg`Choose what to weaken`,
  Fight: msg`Choose what will fight`,
  Attach: msg`Choose what to attach to`,
  GainControl: msg`Choose what to take control of`,
};

const PLAYER_TITLE = /^Choose (a player$|player to )/;
const OTHERWISE = /^otherwise: "([\s\S]*)"$/;
const PAY_LIFE_TITLE = /^Pay (\d+) \{LIFE\}\?$/;
const PICKED_TITLE = /^(.+?) picked (.+)$/;
const USE_TRIGGER_TITLE = /^Use triggered ability of .+\?$/;
const PAY_TITLE = /^Pay ((?:\{[^}]+\}|\d+| )+)\?$/;

/** Wording the rules engine fills in, found in its own message file. */
const PATTERNS: [RegExp, MessageDescriptor][] = [
  [/^Choose permanent to put counter on$/, msg`Choose a permanent to put a counter on`],
  [/^Choose a value for .+$/, msg`Choose the value of X`],
  [/^Select creatures to tap \(total power /, msg`Choose creatures to tap`],
  [/^Choose card\(s\) to put into (your )?hand$/, msg`Choose cards to put into your hand`],
  [/^Choose card\(s\) to put into (your )?library$/, msg`Choose cards to put into your library`],
  [/^Choose card\(s\) to put into (the )?graveyard$/, msg`Choose cards to put into the graveyard`],
  [/^Choose card\(s\) to put into (the )?exile$/, msg`Choose cards to exile`],
  [
    /^Choose card\(s\) to put (in|on)to (the )?battlefield$/,
    msg`Choose cards to put onto the battlefield`,
  ],
  [
    /^Choose card\(s\) to put on the bottom of .*library$/,
    msg`Choose cards to put on the bottom of the library`,
  ],
  [/^Choose card\(s\) to put on top of .*library$/, msg`Choose cards to put on top of the library`],
  [/^Select (a card|(up to )?\d+ cards) from .*library$/, msg`Choose cards from the library`],
  [/^Select (a card|(up to )?\d+ cards) from .*graveyard$/, msg`Choose cards from the graveyard`],
  [/^Select (a card|(up to )?\d+ cards) from .*hand$/, msg`Choose cards from the hand`],
  [/^Search .+ library\?$/, msg`Search the library?`],
  [
    /^Would you like to search your library with this ability\?/,
    msg`Search your library? It will then be shuffled.`,
  ],
  [/^Do you want to sacrifice( .+)?\?$/, msg`Sacrifice it?`],
  [/^Do you want to surveil\?$/, msg`Surveil?`],
  [/^Do you want to scry\?$/, msg`Do you want to scry?`],
  [/^Do you want to shuffle the library\?$/, msg`Shuffle the library?`],
  [/^Reveal cards to other players\?$/, msg`Reveal cards to other players?`],
];

const TITLES: Record<string, MessageDescriptor> = {
  Accept: msg`Accept`,
  Decline: msg`Decline`,
  Pay: msg`Pay`,
  Choose: msg`Choose`,
  "Choose a result": msg`Choose a result`,
  "Apply replacement effect?": msg`Apply replacement effect?`,
  "Apply static effect?": msg`Apply static effect?`,
  "Scry 1 after mulligan?": msg`Scry 1 after mulligan?`,
  "enters tapped.": msg`enters tapped.`,
  "Look at these cards": msg`Look at these cards`,
  "Choose a Basic Land": msg`Choose a basic land type`,
  "Choose a Creature": msg`Choose a creature type`,
  "Choose a Card": msg`Choose a card type`,
  "Choose cards": msg`Choose cards`,
  "Choose targets": msg`Choose targets`,
  "Choose an option": msg`Choose an option`,
  "Choose a color": msg`Choose a color`,
  "Choose colors": msg`Choose colors`,
  "Choose a number": msg`Choose a number`,
  "Choose cards to discard": msg`Choose cards to discard`,
  "Choose permanents to sacrifice": msg`Choose permanents to sacrifice`,
  "Order triggered abilities": msg`Order triggered abilities`,
  "Order cards or abilities": msg`Order cards or abilities`,
  "Exile for cost": msg`Exile for cost`,
  "Reveal for cost": msg`Reveal for cost`,
  "Pay cost": msg`Pay cost`,
  "Pay cost?": msg`Pay cost?`,
  "Put cards back after mulligan": msg`Put cards back after mulligan`,
  "Put on top of library?": msg`Put on top of library?`,
  "Name a card": msg`Name a card`,
  "Roll for first player": msg`Roll for first player`,
  "Confirm action?": msg`Confirm action?`,
  "Confirm?": msg`Confirm?`,
  Discard: msg`Discard`,
  Exile: msg`Exile`,
  Sacrifice: msg`Sacrifice`,
  Scry: msg`Scry`,
  Surveil: msg`Surveil`,
  "Arrange these cards in order.": msg`Arrange these cards in order.`,
  "Put any number on the bottom; the rest on top in any order.": msg`Put any number on the bottom; the rest on top in any order.`,
  "Put any number into your graveyard; the rest on top in any order.": msg`Put any number into your graveyard; the rest on top in any order.`,
};

/** The engine sends its stock prompt wording in English; wording taken from a card stays as sent. */
export function enginePromptText<T extends string | undefined>(text: T): T | string {
  if (text === undefined) return text;
  const known = TITLES[text];
  if (known) return i18n._(known);
  const life = PAY_LIFE_TITLE.exec(text)?.[1];
  if (life) return i18n._(msg`Pay ${life} life?`);
  if (USE_TRIGGER_TITLE.test(text)) return i18n._(msg`Use this triggered ability?`);
  const picked = PICKED_TITLE.exec(text);
  if (picked) {
    const name = stripUsernameTag(picked[1]!);
    const choice = engineOptionLabel(picked[2]!);
    return i18n._(msg`${name} chose ${choice}`);
  }
  const cost = PAY_TITLE.exec(text)?.[1];
  if (cost) return i18n._(msg`Pay ${cost}?`);
  const pattern = PATTERNS.find(([wording]) => wording.test(text));
  if (pattern) return i18n._(pattern[1]);
  const otherwise = OTHERWISE.exec(text)?.[1];
  if (!otherwise) return text;
  const effect = enginePromptText(otherwise);
  return i18n._(msg`Otherwise: ${effect}`);
}

/** An option can be a stock answer, a keyword or a basic land type. */
export function engineOptionLabel(label: string): string {
  const [name, cost] = label.split(" – ");
  if (cost) return `${cardTerm(name!)} – ${cost}`;
  return basicLandName(label) ?? cardTerm(enginePromptText(label));
}

/** A target prompt is titled with the bare intent, such as "Counter". */
export function engineTargetTitle(title: string): string {
  const known = TARGET_TITLES[title];
  if (known) return i18n._(known);
  if (PLAYER_TITLE.test(title)) return i18n._(msg`Choose a player`);
  return i18n._(msg`Choose a target`);
}
