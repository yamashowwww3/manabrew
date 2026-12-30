import type { StepKind } from "@/protocol";
import { scryfallAssetUrl } from "@/lib/scryfallAssets";
import type { InGameCardPreviewSize } from "@/stores/usePreferencesStore";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";
/** The single UI-side list of turn steps, ordered to match the engine's turn
 *  structure. Ids are protocol `StepKind` values — never restate them elsewhere. */
export const PHASES: readonly {
  id: StepKind;
  label: string;
  short: string;
  combat?: boolean;
}[] = [
  {
    id: "untap",
    label: `Untap`,
    short: "UNT",
  },
  {
    id: "upkeep",
    label: `Upkeep`,
    short: "UP",
  },
  {
    id: "draw",
    label: `Draw`,
    short: "DR",
  },
  {
    id: "main1",
    label: `Main 1`,
    short: "M1",
  },
  {
    id: "combatBegin",
    label: `Begin Combat`,
    short: "BC",
    combat: true,
  },
  {
    id: "combatDeclareAttackers",
    label: `Attackers`,
    short: "ATK",
    combat: true,
  },
  {
    id: "combatDeclareBlockers",
    label: `Blockers`,
    short: "BLK",
    combat: true,
  },
  {
    id: "combatFirstStrikeDamage",
    label: `1st Strike`,
    short: "1ST",
    combat: true,
  },
  {
    id: "combatDamage",
    label: `Damage`,
    short: "DMG",
    combat: true,
  },
  {
    id: "combatEnd",
    label: `End Combat`,
    short: "EC",
    combat: true,
  },
  {
    id: "main2",
    label: `Main 2`,
    short: "M2",
  },
  {
    id: "endOfTurn",
    label: `End`,
    short: "END",
  },
  {
    id: "cleanup",
    label: `Cleanup`,
    short: "CL",
  },
];
export const STOP_PHASES = PHASES.filter((phase) => phase.id !== "untap" && phase.id !== "cleanup");
const COMBAT_STEPS = PHASES.filter((phase) => phase.combat).map((phase) => phase.id);
export const PHASE_BAR_ENTRIES: readonly {
  id: string;
  label: string;
  short: string;
  steps: readonly StepKind[];
}[] = STOP_PHASES.flatMap((phase) => {
  if (!phase.combat)
    return [{ id: phase.id, label: phase.label, short: phase.short, steps: [phase.id] }];
  if (phase.id !== COMBAT_STEPS[0]) return [];
  return [{ id: "combat", label: "Combat", short: "ATK", steps: COMBAT_STEPS }];
});
export const TURN_HANDOFF_MS = 2800;
export { MANA_LETTERS as MANA_KEYS } from "@/themes/gameTheme";
export const ZONE_COLUMN_RESERVED_PX = 120;
export const ZONE_TILE_KEY = {
  library: "lib",
  graveyard: "gy",
  exile: "ex",
  command: "cmd",
  attractions: "attr",
  junkyard: "junk",
  revealed: "rev",
} as const;
/** Localized display label for a turn step. Evaluated at call time so it
 * follows the active locale (module constants are frozen at load). */
export function phaseLabel(step: StepKind | string): string {
  switch (step) {
    case "untap":
      return i18n._(msg`Untap`);
    case "upkeep":
      return i18n._(msg`Upkeep`);
    case "draw":
      return i18n._(msg`Draw`);
    case "main1":
      return i18n._(msg`Main 1`);
    case "combatBegin":
      return i18n._(msg`Begin Combat`);
    case "combatDeclareAttackers":
      return i18n._(msg`Attackers`);
    case "combatDeclareBlockers":
      return i18n._(msg`Blockers`);
    case "combatFirstStrikeDamage":
      return i18n._(msg`1st Strike`);
    case "combatDamage":
      return i18n._(msg`Damage`);
    case "combatEnd":
      return i18n._(msg`End Combat`);
    case "main2":
      return i18n._(msg`Main 2`);
    case "endOfTurn":
      return i18n._(msg`End`);
    case "cleanup":
      return i18n._(msg`Cleanup`);
    case "combat":
      return i18n._(msg`Combat`);
    default:
      return step;
  }
}
export function zoneLabel(zoneKey: string): string {
  switch (zoneKey) {
    case ZONE_TILE_KEY.library:
      return i18n._(msg`Library`);
    case ZONE_TILE_KEY.graveyard:
      return i18n._(msg`Graveyard`);
    case ZONE_TILE_KEY.exile:
      return i18n._(msg`Exile`);
    case ZONE_TILE_KEY.command:
      return i18n._(msg`Command zone`);
    case ZONE_TILE_KEY.attractions:
      return i18n._(msg`Attraction deck`);
    case ZONE_TILE_KEY.junkyard:
      return i18n._(msg`Junkyard`);
    case ZONE_TILE_KEY.revealed:
      return i18n._(msg`Revealed`);
    default:
      return ZONE_BADGES[zoneKey]?.label ?? zoneKey;
  }
}
export const zoneBadgeId = (zoneKey: string): string => `zone-${zoneKey}`;

export const ZONE_BADGES: Record<string, { icon: string; label: string }> = {
  [ZONE_TILE_KEY.library]: { icon: "deck", label: "Library" },
  [ZONE_TILE_KEY.graveyard]: { icon: "graveyard", label: "Graveyard" },
  [ZONE_TILE_KEY.exile]: { icon: "exile", label: "Exile" },
  [ZONE_TILE_KEY.command]: { icon: "overlord-helm", label: "Command zone" },
  [ZONE_TILE_KEY.attractions]: { icon: "carousel", label: "Attraction deck" },
  [ZONE_TILE_KEY.junkyard]: { icon: "trash-can", label: "Junkyard" },
  [ZONE_TILE_KEY.revealed]: { icon: "eyeball", label: "Revealed" },
};
/** Standard MTG card back image, served by Scryfall's canonical backs CDN.
 *  UUID `0aeebaf5-8c7d-4636-9e82-8c27447861f7` is the default `card_back_id`
 *  every single-faced card references. */
export const CARD_BACK_IMAGE_URL = scryfallAssetUrl(
  "https://backs.scryfall.io/large/0/a/0aeebaf5-8c7d-4636-9e82-8c27447861f7.jpg",
);

export const PROMPT_LABELS: Record<string, string> = {
  get ["mulligan"]() {
    return i18n._(msg`Keep this hand?`);
  },
  get ["mulliganPutBack"]() {
    return i18n._(msg`Choose cards to put on bottom`);
  },
  get ["chooseAction"]() {
    return i18n._(msg`Play a card or pass priority`);
  },
  get ["chooseAttackers"]() {
    return i18n._(msg`Declare attackers`);
  },
  get ["chooseBlockers"]() {
    return i18n._(msg`Declare blockers`);
  },
  get ["chooseBoardTargets"]() {
    return i18n._(msg`Choose a target`);
  },
  get ["revealCards"]() {
    return i18n._(msg`Look at cards`);
  },
  get ["chooseBoolean"]() {
    return i18n._(msg`Make a choice`);
  },
  get ["chooseFromSelection"]() {
    return i18n._(msg`Choose from options`);
  },
  get ["scry"]() {
    return i18n._(msg`Scry: choose cards to put on the bottom`);
  },
  get ["chooseCards"]() {
    return i18n._(msg`Choose cards`);
  },
  get ["payManaCost"]() {
    return i18n._(msg`Pay mana cost`);
  },
  get ["chooseColor"]() {
    return i18n._(msg`Choose a color`);
  },
  get ["chooseNumber"]() {
    return i18n._(msg`Choose a number`);
  },
  get ["chooseDamageAssignmentOrder"]() {
    return i18n._(msg`Order blockers for damage assignment`);
  },
  get ["chooseCombatDamageAssignment"]() {
    return i18n._(msg`Assign combat damage`);
  },
  get ["reorder"]() {
    return i18n._(msg`Reorder the cards`);
  },
  get ["gameOver"]() {
    return i18n._(msg`Game Over`);
  },
};
export const CARD_BADGES = {
  exerted: {
    label: `EXERTED`,
    style: "bg-card-status-exerted/90 text-text-on-tinted",
  },
  morph: {
    label: `MORPH`,
    style: "bg-card-status-morph/90 text-text-on-tinted",
  },
  bestow: {
    label: `BESTOW`,
    style: "bg-card-status-bestow/90 text-text-on-tinted",
  },
  token: {
    label: `TOKEN`,
    style: "bg-card-status-token/90 text-text-on-tinted",
  },
  transformed: {
    label: `TRANSFORMED`,
    style: "bg-card-status-transformed/90 text-text-on-tinted",
  },
  plotted: {
    label: `PLOTTED`,
    style: "bg-card-status-plotted/90 text-text-on-tinted",
  },
  madnessExiled: {
    label: `MADNESS`,
    style: "bg-card-status-madness/90 text-text-on-tinted",
  },
  warpExiled: {
    label: `WARPED`,
    style: "bg-card-status-warped/90 text-text-on-tinted",
  },
  copy: {
    label: `COPY`,
    style: "bg-card-status-copy/90 text-text-on-tinted",
  },
} as const;
export const ACTION_DRAWER_BUMP_EVENT = "actiondrawer:bump";

const PREVIEW_CARD_SIZE = { width: 300, height: 420 } as const;
const PROMPT_CARD_LINEAR_SCALE = Math.sqrt(0.7);

export const GAME_CARD_SIZES = {
  battlefield: { width: 70, height: 98 },
  hand: { width: 130, height: 182 },
  prompt: {
    width: PREVIEW_CARD_SIZE.width * PROMPT_CARD_LINEAR_SCALE,
    height: PREVIEW_CARD_SIZE.height * PROMPT_CARD_LINEAR_SCALE,
  },
  preview: PREVIEW_CARD_SIZE,
} as const;
export const IN_GAME_CARD_PREVIEW_SCALES = {
  small: 0.75,
  medium: 1,
  large: 1.25,
} as const satisfies Record<InGameCardPreviewSize, number>;
export const CARD_W = GAME_CARD_SIZES.battlefield.width;
export const CARD_H = GAME_CARD_SIZES.battlefield.height;
export const CARD_GAP = 8;
export const PROMPT_CARD_GAP = 10;
export const PROMPT_CARD_ROW_GAP = 12;
export const PASSIVE_CARD_HOVER_SCALE = 1.025;
export const CARD_HOVER_TRANSITION_SECONDS = 0.1;
export const PROMPT_CARD_MODAL_MAX_WIDTH = 964;
export const PROMPT_CARD_MODAL_MAX_WIDTH_CLASS = "max-w-[964px]";
export const PROMPT_MODAL_VIEWPORT_MARGIN = 16;
export const PROMPT_MODAL_MAX_HEIGHT_CLASS = "max-h-[calc(100dvh-16px)]";
export const PROMPT_MODAL_HEIGHT_CLASS = "h-[calc(100dvh-16px)]";
/** Corner radius at CARD_W scale — renderers drawing at other sizes must scale
 *  it proportionally (radius = size * CARD_RADIUS / CARD_W). Keep the ratio in
 *  sync with card-glint's MODERN_CORNER_RADIUS, the corner it paints on modern
 *  frames, so Realistic and Manabrew faces share one corner. */
export const CARD_RADIUS = CARD_W * 0.045;
export const COMBAT_STAGE_OPPONENT_SHIFT = 100;
export const RING_ABILITIES: readonly string[] = [
  "Your Ring-bearer is legendary and can't be blocked by creatures with greater power.",
  "Whenever your Ring-bearer attacks, draw a card, then discard a card.",
  "Whenever your Ring-bearer becomes blocked by a creature, that creature's controller sacrifices it at the end of combat.",
  "Whenever your Ring-bearer deals combat damage to a player, each opponent loses 3 life.",
] as const;
// Card preview hover-delay slider bounds — shared by the Settings page and the
// in-game board settings modal.
export const HOVER_DELAY_MIN = 100;
export const HOVER_DELAY_MAX = 1500;
export const HOVER_DELAY_STEP = 50;
export const AUTOPASS_DELAY_MIN_MS = 700;
export const AUTOPASS_DELAY_MAX_MS = 1500;
export const TRIGGER_ORDER_PROMPT_TITLE = "Order triggered abilities";

export const REPEAT_LIMIT = 50;
export const REPEAT_QUICK_PICKS = [5, 10, 20];
