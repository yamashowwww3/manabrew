import type {
  CardChoiceDto,
  CardDto,
  CheckpointDto,
  ManaColor,
  StackObjectDto,
} from "@/protocol/game";
import type { CardRulesSummary } from "@/types/manabrew";
import type { AvailableAction, PaymentAction } from "@/protocol/prompts/common";
import type { ClientCardDto } from "@/stores/gameStore.types";
import type { ManaAbilityActionInfo } from "@/components/game/manaUtils";
import { displayCardName } from "@/lib/displayCardNames";
import { GAME_CARD_DEFAULTS } from "@/lib/gameCard";
import { useGameStore } from "@/stores/useGameStore";
import {
  CARD_H,
  CARD_W,
  GAME_CARD_SIZES,
  phaseLabel,
  PROMPT_LABELS,
  PROMPT_MODAL_VIEWPORT_MARGIN,
} from "./game.constants";
import { isHorizontalGameCard } from "@/lib/horizontalGameCard";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";

const MANA_COLOR_LABEL: Record<ManaColor, string> = {
  W: `White`,
  U: `Blue`,
  B: `Black`,
  R: `Red`,
  G: `Green`,
  C: `Colorless`,
};

export function fitPromptCardDimensions(
  availableWidth: number,
  viewportHeight: number,
  maxHeight = Number.POSITIVE_INFINITY,
  maxWidth: number = GAME_CARD_SIZES.preview.width,
): { width: number; height: number } {
  const availableCardHeight = Math.max(1, viewportHeight - PROMPT_MODAL_VIEWPORT_MARGIN);
  const width = Math.min(
    maxWidth,
    (availableCardHeight * CARD_W) / CARD_H,
    (Math.max(1, maxHeight) * CARD_W) / CARD_H,
    Math.max(1, availableWidth),
  );
  return { width, height: (width * CARD_H) / CARD_W };
}

export function centeredCardRowOffset(
  availableWidth: number,
  cardCount: number,
  cardWidth: number,
  gap: number,
): number {
  const rowWidth = cardCount * cardWidth + Math.max(0, cardCount - 1) * gap;
  return Math.max(0, (availableWidth - rowWidth) / 2);
}

export function promptCardDisplayDimensions(
  card: CardDto,
  portraitWidth: number,
  face: 0 | 1,
  rotated: boolean,
): { width: number; height: number } {
  const horizontal = isHorizontalGameCard(card, undefined, face);
  const landscape = horizontal && (card.isDoubleFaced || !rotated);
  const scale = portraitWidth / CARD_W;
  return landscape
    ? { width: CARD_H * scale, height: CARD_W * scale }
    : { width: CARD_W * scale, height: CARD_H * scale };
}

export function isPermanentSpellCard(card: Pick<CardDto, "types">): boolean {
  return !card.types.includes("Instant") && !card.types.includes("Sorcery");
}
export function manaAbilityInfos(
  actions: Array<AvailableAction | PaymentAction>,
): ManaAbilityActionInfo[] {
  return actions.flatMap((a) =>
    a.type === "activateManaAbility" || (a.type === "activateAbility" && a.isManaAbility)
      ? [
          {
            cardId: a.cardId,
            abilityIndex: a.abilityIndex,
            description: a.description,
            isManaAbility: true,
            levelUp: a.levelUp,
            cost: a.cost,
            producedMana: a.producedMana,
            actionId: a.id,
          },
        ]
      : [],
  );
}
export function relayAvatarUrl(
  name: string,
  players: readonly { username: string; avatar_url?: string | null }[],
  decks: readonly { username: string; avatar_url?: string | null }[],
): string | null {
  return (
    players.find((player) => player.username === name)?.avatar_url ??
    decks.find((deck) => deck.username === name)?.avatar_url ??
    null
  );
}

export function isBotSeat(
  player: { name: string; isHuman: boolean },
  roomPlayers: readonly { username: string; is_bot?: boolean }[] | undefined,
): boolean {
  if (player.isHuman) return false;
  const seat = roomPlayers?.find((roomPlayer) => roomPlayer.username === player.name);
  return seat ? seat.is_bot === true : true;
}

export function getInitials(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase()
    .slice(0, 2);
}
export function getPromptLabel(promptType?: string): string {
  if (!promptType) return i18n._(msg`Waiting for your next decision`);
  return PROMPT_LABELS[promptType] ?? promptType;
}
export function isCreature(card: Pick<CardRulesSummary, "types">): boolean {
  return card.types?.some((t) => t.toLowerCase() === "creature") ?? false;
}
export function isLethalDamage(card: CardDto, queuedDamage = 0): boolean {
  if (!card.toughness) return false;
  const total = (card.damage ?? 0) + queuedDamage;
  if (total <= 0) return false;
  const toughness = parseInt(card.toughness, 10);
  return !isNaN(toughness) && total >= toughness;
}
export type ScryfallImageSize = "small" | "normal" | "large" | "png" | "border_crop" | "art_crop";
export function stackObjectToCard(obj: StackObjectDto): ClientCardDto {
  if (obj.sourceCard) {
    return {
      ...GAME_CARD_DEFAULTS,
      ...obj.sourceCard,
      id: obj.sourceId,
      zoneId: "stack",
    };
  }
  return {
    ...GAME_CARD_DEFAULTS,
    id: obj.sourceId,
    identity: obj.identity ?? GAME_CARD_DEFAULTS.identity,
    text: "",
    controllerId: obj.controllerId,
    ownerId: obj.ownerId,
    zoneId: "stack",
    isFaceDown: !obj.identity,
  };
}
export function stackObjectAbilityText(obj: StackObjectDto): string {
  const sourceAbilityText = obj.sourceAbilityText?.trim();
  if (sourceAbilityText) return sourceAbilityText;
  return obj.isPermanentSpell ? "" : obj.text.trim();
}
export function getPreviewActionShortcut(
  index: number,
  classLevelUpIndex: number | null,
  classLevel: number | null,
): number {
  if (classLevel !== null && index === classLevelUpIndex) return classLevel;
  const actionPosition =
    index - (classLevelUpIndex !== null && classLevelUpIndex < index ? 1 : 0) + 1;
  return classLevel !== null && actionPosition >= classLevel ? actionPosition + 1 : actionPosition;
}
export interface CardChoiceIndicator {
  key: string;
  kind: CardChoiceDto["kind"] | "exiled";
  label: string;
  description: string;
  colors: ManaColor[];
  /** English names behind the label, for callers that load the printed ones. */
  cardNames?: string[];
}
export type CardWithChoices = Pick<CardDto, "choices" | "exiledCardIds">;

export function hasCardChoices(card: CardWithChoices): boolean {
  return (card.choices?.length ?? 0) > 0 || (card.exiledCardIds?.length ?? 0) > 0;
}

function exiledIndicator(ids: string[]): CardChoiceIndicator {
  const players = useGameStore.getState().gameView?.players ?? [];
  const names = new Map(
    players.flatMap((player) => player.exile.map((card) => [card.id, card.identity.name])),
  );
  const counts = new Map<string, number>();
  for (const id of ids) {
    const name = names.get(id) ?? "";
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const list = [...counts]
    .map(([name, count]) => {
      const shown = name ? displayCardName(name) : i18n._(msg`Face down`);
      return count > 1 ? `${shown} ×${count}` : shown;
    })
    .join(i18n._(msg`, `));
  return {
    key: "exiled",
    kind: "exiled",
    label: i18n._(msg`Exiled: ${ids.length}`),
    description: i18n._(msg`Exiled cards: ${list}`),
    colors: [],
    cardNames: [...counts.keys()].filter(Boolean),
  };
}

export function deriveCardChoiceIndicators(card: CardWithChoices): CardChoiceIndicator[] {
  const exiled = card.exiledCardIds?.length ? [exiledIndicator(card.exiledCardIds)] : [];
  const choices = (card.choices ?? []).map((choice, index): CardChoiceIndicator => {
    switch (choice.kind) {
      case "color": {
        const label = choice.colors.map((color) => MANA_COLOR_LABEL[color]).join(" / ");
        return {
          key: `color-${index}`,
          kind: choice.kind,
          label,
          description: i18n._(msg`Chosen color: ${label}`),
          colors: choice.colors,
        };
      }
      case "type": {
        const label = choice.values.join(", ");
        return {
          key: `type-${index}`,
          kind: choice.kind,
          label,
          description: i18n._(msg`Chosen type: ${label}`),
          colors: [],
        };
      }
      case "namedCard": {
        const label = choice.names.map(displayCardName).join(i18n._(msg`, `));
        return {
          key: `named-card-${index}`,
          kind: choice.kind,
          label,
          description: i18n._(msg`Named card: ${label}`),
          colors: [],
          cardNames: choice.names,
        };
      }
      case "chosenCard": {
        const label = choice.count === 1 ? `one card` : `${choice.count} cards`;
        return {
          key: `chosen-card-${index}`,
          kind: choice.kind,
          label,
          description: i18n._(msg`Chosen cards: ${choice.count}`),
          colors: [],
        };
      }
      case "number":
        return {
          key: `number-${index}`,
          kind: choice.kind,
          label: `#${choice.value}`,
          description: i18n._(msg`Chosen number: ${choice.value}`),
          colors: [],
        };
      case "mode":
        return {
          key: `mode-${index}`,
          kind: choice.kind,
          label: choice.value,
          description: i18n._(msg`Chosen mode: ${choice.value}`),
          colors: [],
        };
      case "player":
        return {
          key: `player-${choice.playerId}`,
          kind: choice.kind,
          label: choice.name,
          description: i18n._(msg`Chosen player: ${choice.name}`),
          colors: [],
        };
    }
  });
  return [...choices, ...exiled];
}

export function stepLabel(step: CheckpointDto["step"]): string {
  return phaseLabel(step);
}

export function checkpointLabel(checkpoint: CheckpointDto): string {
  if (checkpoint.decision) {
    return i18n._(
      msg`Decision #${checkpoint.checkpointId}, ${checkpoint.decision.toLowerCase()} (turn ${checkpoint.turn}, ${stepLabel(checkpoint.step)})`,
    );
  }
  return i18n._(msg`Turn ${checkpoint.turn}, ${stepLabel(checkpoint.step)}`);
}

export function opponentsInTurnOrder<T extends { id: string }>(
  players: readonly T[],
  localPlayerId: string,
): T[] {
  const index = players.findIndex((player) => player.id === localPlayerId);
  return [...players.slice(index + 1), ...players.slice(0, Math.max(0, index))];
}

export function gameRound(turn: number, playerCount: number): number {
  return Math.ceil(turn / playerCount);
}

export function togglePhaseStops(
  steps: readonly string[],
  stops: ReadonlySet<string> | undefined,
  toggle: (step: string) => void,
): void {
  const on = steps.some((step) => stops?.has(step));
  for (const step of steps) if (!!stops?.has(step) === on) toggle(step);
}
