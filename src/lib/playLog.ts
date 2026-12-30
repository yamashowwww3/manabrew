import type { CardDto, CheckpointDto, StepKind } from "@/protocol/game";
import { isAbilitySource } from "@/lib/stackSource";
import type { ClientGameView } from "@/stores/gameStore.types";
import type { SideboardDiff } from "@/lib/sideboard";

/** What only the on-screen log needs. Exported records leave it out. */
export interface PublicEventDetail {
  activePlayerId: string;
  cardId?: string;
  types?: string[];
  ability?: boolean;
  lifeFrom?: number;
  count?: number;
  x?: number;
  screenOnly?: boolean;
}

export interface PublicEvent {
  seq: number;
  turn: number;
  step: StepKind;
  kind:
    | "life"
    | "stackAdd"
    | "stackRemove"
    | "attack"
    | "block"
    | "zoneMove"
    | "draw"
    | "gameOver"
    | "rewind";
  text: string;
  playerId?: string;
  cardName?: string;
  targets?: string[];
  from?: string;
  to?: string;
  life?: Record<string, number>;
  detail?: PublicEventDetail;
}

export interface GameLogRecord {
  gameId: string;
  matchId?: string;
  gameNumber?: number;
  startedAt: string;
  players: { id: string; name: string }[];
  checkpoints: CheckpointDto[];
  events: PublicEvent[];
  lifeHistory: { turn: number; step: StepKind; life: Record<string, number> }[];
  winnerId?: string | null;
  gameOver: boolean;
  partialFromStart: boolean;
  rewinds: number;
}

export interface SideboardRecord {
  afterGame: number;
  cardsIn: { name: string; count: number }[];
  cardsOut: { name: string; count: number }[];
}

export interface MatchLogRecord {
  exportedAt: string;
  matchId?: string;
  bestOf?: number;
  players: string[];
  score?: { username: string; wins: number }[];
  winner?: string;
  games: GameLogRecord[];
  sideboarding: SideboardRecord[];
}

const PRIVATE_LOG_PATTERNS = [
  /\bdraws?\b.*\bcard/i,
  /\bdrew\b/i,
  /search(es|ed)? (his|her|their|your)? ?library/i,
  /\bscr(y|ies)\b/i,
  /\bsurveils?\b/i,
  /looks? at the top/i,
  /puts? .* into (his|her|their|your) hand/i,
  /(top|bottom) of (his|her|their|your) library/i,
  /reveals? .* from (his|her|their|your) hand/i,
];

export function sanitizeForgeLogLine(line: string): string | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  if (PRIVATE_LOG_PATTERNS.some((pattern) => pattern.test(trimmed))) return null;
  return trimmed;
}

function checkpointKey(checkpoint: CheckpointDto): string {
  return JSON.stringify([
    checkpoint.turn,
    checkpoint.step,
    checkpoint.activePlayerId,
    checkpoint.decision ?? "",
    checkpoint.decidingPlayerId ?? "",
    checkpoint.log ?? [],
  ]);
}

/** An open checkpoint keeps gathering log lines; that alone is not a rewind. */
function continues(before: CheckpointDto, after: CheckpointDto): boolean {
  const lines = before.log ?? [];
  return (
    (after.log?.length ?? 0) >= lines.length &&
    lines.every((line, index) => after.log?.[index] === line) &&
    checkpointKey({ ...before, log: [] }) === checkpointKey({ ...after, log: [] })
  );
}

export function mergeCheckpoints(
  existing: CheckpointDto[],
  incoming: CheckpointDto[],
): { checkpoints: CheckpointDto[]; rewound: boolean } {
  const normalize = (checkpoints: CheckpointDto[]) =>
    checkpoints.map((checkpoint) =>
      Array.isArray(checkpoint.log) ? checkpoint : { ...checkpoint, log: [] },
    );
  existing = normalize(existing);
  incoming = normalize(incoming);
  if (incoming.length === 0) return { checkpoints: existing, rewound: false };
  const byId = new Map(existing.map((checkpoint) => [checkpoint.checkpointId, checkpoint]));
  let rewound = false;
  let truncateFrom = Number.POSITIVE_INFINITY;
  for (const checkpoint of incoming) {
    const before = byId.get(checkpoint.checkpointId);
    if (before && !continues(before, checkpoint)) {
      rewound = true;
      truncateFrom = Math.min(truncateFrom, checkpoint.checkpointId);
    }
  }
  const incomingMax = Math.max(...incoming.map((checkpoint) => checkpoint.checkpointId));
  const existingMax =
    existing.length > 0 ? Math.max(...existing.map((checkpoint) => checkpoint.checkpointId)) : -1;
  if (incomingMax < existingMax) {
    rewound = true;
    truncateFrom = Math.min(truncateFrom, incomingMax + 1);
  }
  const kept = existing.filter((checkpoint) => checkpoint.checkpointId < truncateFrom);
  const merged = new Map(kept.map((checkpoint) => [checkpoint.checkpointId, checkpoint]));
  for (const checkpoint of incoming) merged.set(checkpoint.checkpointId, checkpoint);
  return {
    checkpoints: [...merged.values()].sort((a, b) => a.checkpointId - b.checkpointId),
    rewound,
  };
}

const STEP_LABELS: Record<StepKind, string> = {
  untap: "アンタップ",
  upkeep: "アップキープ",
  draw: "ドロー",
  main1: "メイン1",
  combatBegin: "戦闘開始",
  combatDeclareAttackers: "攻撃宣言",
  combatDeclareBlockers: "ブロック宣言",
  combatFirstStrikeDamage: "先制攻撃ダメージ",
  combatDamage: "戦闘ダメージ",
  combatEnd: "戦闘終了",
  main2: "メイン2",
  endOfTurn: "終了",
  cleanup: "クリンナップ",
};

export function stepLabel(step: StepKind): string {
  return STEP_LABELS[step] ?? step;
}

const ZONE_LABELS: Record<string, string> = {
  battlefield: "戦場",
  hand: "手札",
  library: "ライブラリー",
  graveyard: "墓地",
  exile: "追放",
  command: "統率領域",
  stack: "スタック",
  sideboard: "サイドボード",
};

function visibleCardNames(view: ClientGameView): Map<string, string> {
  const names = new Map<string, string>();
  for (const zone of view.zones) {
    for (const card of zone.cards) {
      if (card.visibility === "visible" && !card.isFaceDown) names.set(card.id, card.identity.name);
    }
  }
  for (const item of view.stack) {
    if (item.identity) names.set(item.sourceId, item.identity.name);
    if (item.sourceCard) names.set(item.sourceCard.id, item.sourceCard.identity.name);
  }
  return names;
}

function visibleCards(view: ClientGameView): Map<string, CardDto> {
  const cards = new Map<string, CardDto>();
  for (const zone of view.zones) {
    for (const card of zone.cards) if (card.visibility === "visible") cards.set(card.id, card);
  }
  return cards;
}

function cardLocations(view: ClientGameView): Map<string, string> {
  const locations = new Map<string, string>();
  for (const item of view.stack) locations.set(item.sourceId, "stack");
  for (const zone of view.zones) {
    for (const card of zone.cards) locations.set(card.id, zone.zone);
  }
  return locations;
}

/** Hidden cards carry no lasting id, so where one came from shows only in the counts. */
function hiddenSource(
  previous: ClientGameView,
  next: ClientGameView,
  card: CardDto,
): string | undefined {
  const before = previous.players.find((player) => player.id === card.ownerId);
  const after = next.players.find((player) => player.id === card.ownerId);
  if (!before || !after) return undefined;
  if (after.handCount < before.handCount) return "hand";
  return after.libraryCount < before.libraryCount ? "library" : undefined;
}

/** The value paid for X, which Forge appends to the stack text as "(X=3)". */
export function stackXValue(text: string): number | undefined {
  const match = /\(X=(\d+)\)/.exec(text);
  return match ? Number(match[1]) : undefined;
}

const PUBLIC_ZONES = new Set(["battlefield", "graveyard", "exile", "command", "stack"]);

export function extractPublicEvents(
  previous: ClientGameView | null,
  next: ClientGameView,
  seq: number,
): PublicEvent[] {
  if (!previous || previous.gameId !== next.gameId) return [];
  const events: PublicEvent[] = [];
  // The next view after a cleanup discard is already in the following turn.
  const cleanup: PublicEvent[] = [];
  const endedInCleanup = previous.step === "cleanup" && next.turn !== previous.turn;
  const activePlayerId = next.activePlayerId;
  const base = { seq, turn: next.turn, step: next.step, detail: { activePlayerId } };
  const playerName = (id: string) => next.players.find((player) => player.id === id)?.name ?? id;
  const names = visibleCardNames(next);
  const previousNames = visibleCardNames(previous);
  const resolveTarget = (kind: string, id: string) =>
    kind === "player" ? playerName(id) : (names.get(id) ?? previousNames.get(id) ?? "対象");

  for (const player of next.players) {
    const before = previous.players.find((candidate) => candidate.id === player.id);
    if (before && before.life !== player.life) {
      events.push({
        ...base,
        kind: "life",
        playerId: player.id,
        text: `ライフ: ${player.name} ${before.life} → ${player.life}`,
        life: Object.fromEntries(next.players.map((candidate) => [candidate.id, candidate.life])),
        detail: { activePlayerId, lifeFrom: before.life },
      });
    }
    const drawn = Math.min(
      player.handCount - (before?.handCount ?? player.handCount),
      (before?.libraryCount ?? 0) - player.libraryCount,
    );
    if (drawn > 0 && next.turn > 0) {
      events.push({
        ...base,
        kind: "draw",
        playerId: player.id,
        text: `ドロー: ${player.name} ${drawn}枚`,
        detail: { activePlayerId, count: drawn, screenOnly: true },
      });
    }
  }

  const previousStack = new Map(previous.stack.map((item) => [item.id, item]));
  for (const item of next.stack) {
    const before = previousStack.get(item.id);
    if (before && !before.isCasting) continue;
    if (item.isCasting) continue;
    const cardName = item.identity?.name ?? item.sourceCard?.identity.name;
    const isAbility = !item.sourceCard || isAbilitySource(item.sourceCard);
    const targets = (item.targets ?? []).map((target) => resolveTarget(target.kind, target.id));
    const x = stackXValue(item.text);
    events.push({
      ...base,
      kind: "stackAdd",
      playerId: item.controllerId,
      cardName,
      targets,
      text: isAbility
        ? `能力: ${cardName ?? "能力"}${item.text ? ` — ${item.text}` : ""}${targets.length ? `（対象: ${targets.join(", ")}）` : ""}`
        : `呪文: ${cardName ?? item.text}${cardName && x !== undefined ? `（X=${x}）` : ""}${targets.length ? `（対象: ${targets.join(", ")}）` : ""}`,
      detail: { activePlayerId, cardId: item.sourceId, ability: isAbility, x },
    });
  }
  const nextStackIds = new Set(next.stack.map((item) => item.id));
  for (const item of previous.stack) {
    if (item.isCasting || nextStackIds.has(item.id)) continue;
    const cardName = item.identity?.name ?? item.sourceCard?.identity.name;
    events.push({
      ...base,
      kind: "stackRemove",
      playerId: item.controllerId,
      cardName,
      text: `スタックから離れた: ${cardName ?? item.text}（解決／打ち消し）`,
    });
  }

  const previousBattlefield = new Map(previous.battlefield.map((card) => [card.id, card]));
  for (const card of next.battlefield) {
    const before = previousBattlefield.get(card.id);
    if (card.isAttacking && !before?.isAttacking) {
      const targetId = card.attackTargetId ?? card.attackingPlayerId;
      const target = targetId ? resolveTarget("card", targetId) : undefined;
      events.push({
        ...base,
        kind: "attack",
        playerId: card.controllerId,
        cardName: card.identity.name,
        targets: target ? [target] : [],
        text: `攻撃: ${card.identity.name}${target ? `（対象: ${target}）` : ""}`,
        detail: { activePlayerId, cardId: card.id },
      });
    }
  }
  const previousBlocks = new Set(
    previous.combatAssignments.map((block) => `${block.blockerId}:${block.attackerId}`),
  );
  for (const block of next.combatAssignments) {
    if (previousBlocks.has(`${block.blockerId}:${block.attackerId}`)) continue;
    const blocker = names.get(block.blockerId) ?? "ブロッカー";
    const attacker = names.get(block.attackerId) ?? "攻撃クリーチャー";
    events.push({
      ...base,
      kind: "block",
      cardName: blocker,
      targets: [attacker],
      text: `ブロック: ${blocker} → ${attacker}`,
    });
  }

  const previousLocations = cardLocations(previous);
  const nextLocations = cardLocations(next);
  const cards = visibleCards(next);
  for (const [cardId, to] of nextLocations) {
    const from = previousLocations.get(cardId);
    if (!from) {
      const card = cards.get(cardId);
      if (!card || card.isFaceDown || !PUBLIC_ZONES.has(to) || to === "stack") continue;
      const source = hiddenSource(previous, next, card);
      if (!source && !card.identity.isToken) continue;
      events.push({
        ...base,
        kind: "zoneMove",
        playerId: card.controllerId,
        cardName: card.identity.name,
        from: source,
        to,
        text: `ゾーン移動: ${card.identity.name}（→ ${ZONE_LABELS[to] ?? to}）`,
        detail: { activePlayerId, cardId, types: card.types, screenOnly: true },
      });
      continue;
    }
    if (from === to) continue;
    if (!PUBLIC_ZONES.has(from) && !PUBLIC_ZONES.has(to)) continue;
    if (to === "hand" || to === "library" || to === "sideboard") {
      if (!PUBLIC_ZONES.has(from)) continue;
    }
    const cardName = names.get(cardId) ?? previousNames.get(cardId);
    if (!cardName) continue;
    const card = cards.get(cardId);
    const resolvedPermanent = from === "stack" && to === "battlefield";
    const discarded = from === "hand" && to === "graveyard";
    (discarded && endedInCleanup ? cleanup : events).push({
      ...base,
      ...(discarded && endedInCleanup ? { turn: previous.turn, step: previous.step } : {}),
      kind: "zoneMove",
      playerId: card?.controllerId,
      cardName,
      from,
      to,
      text: `ゾーン移動: ${cardName}（${ZONE_LABELS[from] ?? from} → ${ZONE_LABELS[to] ?? to}）`,
      detail: {
        activePlayerId: discarded && endedInCleanup ? previous.activePlayerId : activePlayerId,
        cardId,
        types: card?.types,
        screenOnly: resolvedPermanent,
      },
    });
  }

  if (next.gameOver && !previous.gameOver) {
    events.push({
      ...base,
      kind: "gameOver",
      playerId: next.winnerId ?? undefined,
      text: next.winnerId
        ? `ゲーム終了: ${playerName(next.winnerId)} の勝ち`
        : "ゲーム終了: 引き分け",
    });
  }
  return [...cleanup, ...events];
}

export function parseSideboardDiff(raw: string | null): SideboardDiff | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<SideboardDiff>;
    const valid = (entries: unknown): entries is { name: string; count: number }[] =>
      Array.isArray(entries) &&
      entries.every(
        (entry) =>
          entry &&
          typeof entry === "object" &&
          typeof (entry as { name?: unknown }).name === "string" &&
          typeof (entry as { count?: unknown }).count === "number",
      );
    if (!valid(parsed.cardsIn) || !valid(parsed.cardsOut)) return null;
    return { cardsIn: parsed.cardsIn, cardsOut: parsed.cardsOut };
  } catch {
    return null;
  }
}

export function readSideboardRecords(
  matchId: string | undefined,
  storage: Pick<Storage, "getItem"> | null,
): SideboardRecord[] {
  if (!matchId || !storage) return [];
  const records: SideboardRecord[] = [];
  for (const afterGame of [1, 2]) {
    const diff = parseSideboardDiff(
      storage.getItem(`manabrew:sideboard-diff:${matchId}:${afterGame}`),
    );
    if (diff) records.push({ afterGame, cardsIn: diff.cardsIn, cardsOut: diff.cardsOut });
  }
  return records;
}

function sanitizedCheckpoints(game: GameLogRecord): CheckpointDto[] {
  return (game.checkpoints ?? []).map((checkpoint) => ({
    ...checkpoint,
    log: (checkpoint.log ?? [])
      .map(sanitizeForgeLogLine)
      .filter((line): line is string => line !== null),
  }));
}

function exportedEvents(game: GameLogRecord): PublicEvent[] {
  return game.events
    .filter((event) => !event.detail?.screenOnly)
    .map(({ detail: _detail, ...event }) => event);
}

export function buildMatchLog(input: {
  games: GameLogRecord[];
  matchId?: string;
  bestOf?: number;
  score?: { username: string; wins: number }[];
  winner?: string;
  sideboarding: SideboardRecord[];
  exportedAt?: string;
}): MatchLogRecord {
  const games = [...input.games]
    .sort(
      (a, b) => (a.gameNumber ?? 0) - (b.gameNumber ?? 0) || a.startedAt.localeCompare(b.startedAt),
    )
    .map((game) => ({
      ...game,
      checkpoints: sanitizedCheckpoints(game),
      events: exportedEvents(game),
    }));
  const players = [...new Set(games.flatMap((game) => game.players.map((player) => player.name)))];
  return {
    exportedAt: input.exportedAt ?? new Date().toISOString(),
    matchId: input.matchId,
    bestOf: input.bestOf,
    players,
    score: input.score,
    winner: input.winner,
    games,
    sideboarding: input.sideboarding,
  };
}

export function renderMatchLogJson(record: MatchLogRecord): string {
  return JSON.stringify(record, null, 2);
}

export function renderMatchLogMarkdown(record: MatchLogRecord): string {
  const lines: string[] = [];
  lines.push(`# マッチ記録: ${record.players.join(" vs ") || "対戦"}`);
  lines.push(`- 書き出し日時: ${record.exportedAt}`);
  if (record.bestOf) lines.push(`- 形式: BO${record.bestOf}`);
  if (record.score?.length) {
    lines.push(
      `- スコア: ${record.score.map((entry) => `${entry.username} ${entry.wins}`).join(" - ")}`,
    );
  }
  if (record.winner) lines.push(`- マッチ勝者: ${record.winner}`);
  lines.push("");
  record.games.forEach((game, index) => {
    const gameNumber = game.gameNumber ?? index + 1;
    const winnerName = game.players.find((player) => player.id === game.winnerId)?.name;
    lines.push(`## Game ${gameNumber}${winnerName ? ` — ${winnerName} の勝ち` : ""}`);
    if (game.partialFromStart)
      lines.push("- 注記: 記録開始が対戦途中からのため、序盤が欠けている可能性があります。");
    if (game.rewinds > 0)
      lines.push(`- 注記: 巻き戻し ${game.rewinds} 回（破棄された進行は含みません）`);
    const playerName = (id?: string) =>
      game.players.find((player) => player.id === id)?.name ?? id ?? "";
    let currentTurn = -1;
    const timeline: { turn: number; step: StepKind; seq: number; text: string }[] = [];
    for (const event of game.events) {
      timeline.push({ turn: event.turn, step: event.step, seq: event.seq, text: event.text });
    }
    for (const checkpoint of game.checkpoints) {
      for (const logLine of checkpoint.log ?? []) {
        timeline.push({
          turn: checkpoint.turn,
          step: checkpoint.step,
          seq: checkpoint.checkpointId,
          text: logLine,
        });
      }
      if (checkpoint.decision && checkpoint.decision !== "Pass priority") {
        timeline.push({
          turn: checkpoint.turn,
          step: checkpoint.step,
          seq: checkpoint.checkpointId,
          text: `決定: ${playerName(checkpoint.decidingPlayerId)} — ${checkpoint.decision}`,
        });
      }
    }
    timeline.sort((a, b) => a.turn - b.turn || a.seq - b.seq);
    for (const entry of timeline) {
      if (entry.turn !== currentTurn) {
        currentTurn = entry.turn;
        lines.push("");
        lines.push(`### ターン${entry.turn}`);
      }
      lines.push(`- [${stepLabel(entry.step)}] ${entry.text}`);
    }
    if (game.lifeHistory.length > 0) {
      const summary = game.lifeHistory
        .map(
          (entry) =>
            `T${entry.turn}: ${game.players.map((player) => entry.life[player.id] ?? "-").join("-")}`,
        )
        .join(" → ");
      lines.push("");
      lines.push(`- ライフ推移: ${summary}`);
    }
    lines.push("");
    const sideboard = record.sideboarding.find((entry) => entry.afterGame === gameNumber);
    if (sideboard) {
      lines.push(`## サイドボーディング（Game ${gameNumber} → ${gameNumber + 1}）`);
      lines.push(
        `- イン: ${sideboard.cardsIn.length ? sideboard.cardsIn.map((entry) => `+${entry.count} ${entry.name}`).join(", ") : "なし"}`,
      );
      lines.push(
        `- アウト: ${sideboard.cardsOut.length ? sideboard.cardsOut.map((entry) => `-${entry.count} ${entry.name}`).join(", ") : "なし"}`,
      );
      lines.push("");
    }
  });
  return lines.join("\n").trimEnd() + "\n";
}
