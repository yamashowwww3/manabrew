import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";
import type { PublicEvent } from "@/lib/playLog";

export type TrialLogKind =
  | "cast"
  | "ability"
  | "attack"
  | "block"
  | "life"
  | "draw"
  | "land"
  | "put"
  | "resolve"
  | "graveyard"
  | "discard"
  | "mill"
  | "exile"
  | "hand"
  | "library"
  | "rewind"
  | "gameOver";

export interface TrialLogCard {
  name: string;
  cardId?: string;
  count: number;
}

export interface TrialLogLine {
  key: string;
  kind: TrialLogKind;
  playerId?: string;
  cards: TrialLogCard[];
  targets: string[];
  from?: number;
  to?: number;
  x?: number;
}

export interface TrialLogTurn {
  key: string;
  turn: number;
  activePlayerId?: string;
  lines: TrialLogLine[];
}

export const LOG_CARDS = "\u0001";
export const LOG_TARGETS = "\u0002";

function zoneMoveKind({ from, to, detail }: PublicEvent): TrialLogKind | null {
  const types = detail?.types ?? [];
  switch (to) {
    case "battlefield":
      if (!from || from === "stack") return "resolve";
      return from === "hand" && types.includes("Land") ? "land" : "put";
    case "graveyard":
      if (from === "stack")
        return types.includes("Instant") || types.includes("Sorcery") ? null : "graveyard";
      if (from === "hand") return "discard";
      return from === "library" ? "mill" : "graveyard";
    case "exile":
      return "exile";
    case "hand":
      return "hand";
    case "library":
      return "library";
    default:
      return null;
  }
}

function kindOf(event: PublicEvent): TrialLogKind | null {
  switch (event.kind) {
    case "stackAdd":
      return event.detail?.ability ? "ability" : "cast";
    case "stackRemove":
      return null;
    case "zoneMove":
      return zoneMoveKind(event);
    default:
      return event.kind;
  }
}

const MERGED_KINDS = new Set<TrialLogKind>([
  "attack",
  "graveyard",
  "discard",
  "mill",
  "exile",
  "hand",
  "library",
  "put",
]);

function addCard(cards: TrialLogCard[], event: PublicEvent): void {
  if (!event.cardName) return;
  const same = cards.find((card) => card.name === event.cardName);
  if (same) same.count += 1;
  else cards.push({ name: event.cardName, cardId: event.detail?.cardId, count: 1 });
}

export function trialLogTurns(events: readonly PublicEvent[]): TrialLogTurn[] {
  const turns: TrialLogTurn[] = [];
  let mergeKey = "";
  events.forEach((event, index) => {
    const kind = kindOf(event);
    if (!kind) return;
    let turn = turns.at(-1);
    if (!turn || turn.turn !== event.turn) {
      const activePlayerId = event.detail?.activePlayerId;
      turn = { key: `${event.turn}:${index}`, turn: event.turn, activePlayerId, lines: [] };
      turns.push(turn);
      mergeKey = "";
    }
    const key = [kind, event.playerId, event.seq, event.step, event.targets?.join()].join("|");
    const last = turn.lines.at(-1);
    if (last && key === mergeKey && MERGED_KINDS.has(kind)) {
      addCard(last.cards, event);
      return;
    }
    mergeKey = key;
    const cards: TrialLogCard[] = [];
    addCard(cards, event);
    turn.lines.push({
      key: `${event.turn}:${index}`,
      kind,
      playerId: event.playerId,
      cards,
      targets: event.targets ?? [],
      from: event.detail?.lifeFrom,
      to: event.detail?.count ?? (event.playerId ? event.life?.[event.playerId] : undefined),
      x: event.detail?.x,
    });
  });
  return turns;
}

/** The sentence for one line, with `LOG_CARDS` and `LOG_TARGETS` where the names go. */
export function trialLogText(line: TrialLogLine, playerName: string): string {
  const { from = 0, to = 0 } = line;
  switch (line.kind) {
    case "cast":
      return i18n._(msg`Cast ${LOG_CARDS}`);
    case "ability":
      return i18n._(msg`${LOG_CARDS}: ability`);
    case "attack":
      return i18n._(msg`Attacked with ${LOG_CARDS}`);
    case "block":
      return i18n._(msg`Blocked ${LOG_TARGETS} with ${LOG_CARDS}`);
    case "life":
      return i18n._(msg`${playerName}: life ${from} → ${to}`);
    case "draw":
      return i18n._(msg`Cards drawn: ${to}`);
    case "land":
      return i18n._(msg`Played ${LOG_CARDS}`);
    case "put":
      return i18n._(msg`Put ${LOG_CARDS} onto the battlefield`);
    case "resolve":
      return i18n._(msg`${LOG_CARDS} entered the battlefield`);
    case "graveyard":
      return i18n._(msg`${LOG_CARDS} went to the graveyard`);
    case "discard":
      return i18n._(msg`Discarded ${LOG_CARDS}`);
    case "mill":
      return i18n._(msg`${LOG_CARDS} went from library to graveyard`);
    case "exile":
      return i18n._(msg`${LOG_CARDS} was exiled`);
    case "hand":
      return i18n._(msg`${LOG_CARDS} returned to hand`);
    case "library":
      return i18n._(msg`${LOG_CARDS} returned to library`);
    case "rewind":
      return i18n._(msg`Took an action back`);
    case "gameOver":
      return line.playerId
        ? i18n._(msg`Game over: ${playerName} won`)
        : i18n._(msg`Game over: draw`);
  }
}
