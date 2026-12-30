import type { CardDto, ZoneKind } from "@/protocol/game";
import type { Prompt, PromptInput } from "@/protocol";
import type { ClientGameView } from "@/stores/gameStore.types";

export interface RevealedCard {
  card: CardDto;
  ownerId: string;
  zone: ZoneKind;
  turn: number;
}

/** Looking through a whole library says nothing about what the opponent holds. */
const WHOLE_LIBRARY = 20;

function fromCards(
  cards: readonly CardDto[],
  localId: string,
  turn: number,
  zoneOf: (card: CardDto) => ZoneKind | undefined,
): RevealedCard[] {
  const revealed = cards.flatMap((card) => {
    const zone = zoneOf(card);
    return !card.isFaceDown &&
      card.ownerId &&
      card.ownerId !== localId &&
      (zone === "hand" || zone === "library")
      ? [{ card, ownerId: card.ownerId, zone, turn }]
      : [];
  });
  const fromLibrary = revealed.filter((entry) => entry.zone === "library").length;
  return fromLibrary < WHOLE_LIBRARY
    ? revealed
    : revealed.filter((entry) => entry.zone !== "library");
}

export function revealedByPrompt(
  input: PromptInput,
  localId: string,
  turn: number,
): RevealedCard[] {
  if (input.type === "revealCards") return fromCards(input.cards, localId, turn, () => input.zone);
  if (input.type === "chooseCards" || input.type === "scry")
    return fromCards(input.cards, localId, turn, (card) => card.zone);
  return [];
}

/**
 * A choice made while a card enters shows that card in its owner's hand until
 * it lands. The engine announces such a choice with the card and nothing else.
 */
export function announcedCardId(prompt: Prompt): string | null {
  const { input, sourceCard } = prompt;
  return input.type === "revealCards" && input.cards.length === 0 && sourceCard?.zone === "hand"
    ? sourceCard.id
    : null;
}

/** Cards in opposing hands that came into view between two states. */
export function revealedByView(
  previous: ClientGameView | null,
  next: ClientGameView,
  localId: string,
): RevealedCard[] {
  const seen = new Set(
    previous?.players.flatMap((player) => player.hand.map((card) => card.id)) ?? [],
  );
  return next.players
    .filter((player) => player.id !== localId)
    .flatMap((player) => player.hand)
    .filter((card) => !seen.has(card.id) && !card.isFaceDown && card.identity.name)
    .map((card) => ({ card, ownerId: card.ownerId, zone: "hand" as const, turn: next.turn }));
}
