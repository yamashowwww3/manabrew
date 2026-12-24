import type { Deck } from "@/protocol/deck";
import type { MatchLogRecord } from "@/lib/playLog";

export interface MatchReportPlayer {
  name: string;
  deck_name: string;
  decklist: string;
  is_bot: boolean;
}

export interface MatchReportPayload {
  match_key: string;
  reporter: string;
  played_at: string;
  best_of: number;
  format: string;
  is_bot: boolean;
  players: MatchReportPlayer[];
  score: { username: string; wins: number }[];
  winner: string;
  games: {
    game_number: number;
    winner: string;
    first_player: string;
    started_at: string;
  }[];
  sideboarding: {
    player: string;
    after_game: number;
    cards_in: { name: string; count: number }[];
    cards_out: { name: string; count: number }[];
  }[];
  log: MatchLogRecord;
}

export function decklistText(deck: Deck | undefined): string {
  if (!deck) return "";
  const section = (cards: Deck["cards"] | undefined) => {
    const counts = new Map<string, number>();
    for (const card of cards ?? []) {
      counts.set(card.identity.name, (counts.get(card.identity.name) ?? 0) + 1);
    }
    return [...counts.entries()].map(([name, count]) => `${count} ${name}`);
  };
  const lines = section(deck.cards);
  const sideboard = section(deck.sideboard ?? []);
  if (sideboard.length > 0) lines.push("", "Sideboard", ...sideboard);
  return lines.join("\n");
}

export function firstPlayerName(game: MatchLogRecord["games"][number]): string {
  const first = (game.checkpoints ?? []).find((checkpoint) => checkpoint.turn === 1);
  if (!first) return "";
  return (game.players ?? []).find((player) => player.id === first.activePlayerId)?.name ?? "";
}

export function buildMatchReport(input: {
  log: MatchLogRecord;
  reporter: string;
  players: MatchReportPlayer[];
  isBot: boolean;
  format?: string;
  // Engine seat labels ("You") and tagged usernames ("alice@1234") are not
  // names worth filing under; callers map them to display names so both
  // clients' reports merge under the same player names.
  nameMap?: Record<string, string>;
}): MatchReportPayload | null {
  const rename = (name: string) => input.nameMap?.[name] ?? name;
  const reporter = rename(input.reporter);
  const players = input.players.map((player) => ({ ...player, name: rename(player.name) }));
  const log: MatchLogRecord = {
    ...input.log,
    players: (input.log.players ?? []).map(rename),
    winner: input.log.winner ? rename(input.log.winner) : input.log.winner,
    score: input.log.score?.map((entry) => ({ ...entry, username: rename(entry.username) })),
    games: (input.log.games ?? []).map((game) => ({
      ...game,
      players: (game.players ?? []).map((player) => ({ ...player, name: rename(player.name) })),
    })),
  };
  input = { ...input, log, reporter, players };
  const games = input.log.games ?? [];
  if (games.length === 0 || !input.reporter) return null;
  const matchKey = input.log.matchId ?? games[0].gameId;
  if (!matchKey) return null;
  const wins = new Map<string, number>();
  for (const game of games) {
    const winner = (game.players ?? []).find((player) => player.id === game.winnerId)?.name;
    if (winner) wins.set(winner, (wins.get(winner) ?? 0) + 1);
  }
  const score =
    input.log.score && input.log.score.length > 0
      ? input.log.score
      : input.players.map((player) => ({
          username: player.name,
          wins: wins.get(player.name) ?? 0,
        }));
  const winner =
    input.log.winner ??
    (score.length > 0 && score[0].wins !== score[1]?.wins
      ? [...score].sort((a, b) => b.wins - a.wins)[0].username
      : "");
  return {
    match_key: matchKey,
    reporter: input.reporter,
    played_at: games[0].startedAt,
    best_of: input.log.bestOf ?? 1,
    format: input.format ?? "standard",
    is_bot: input.isBot,
    players: input.players,
    score,
    winner,
    games: games.map((game, index) => ({
      game_number: game.gameNumber ?? index + 1,
      winner: (game.players ?? []).find((player) => player.id === game.winnerId)?.name ?? "",
      first_player: firstPlayerName(game),
      started_at: game.startedAt,
    })),
    sideboarding: (input.log.sideboarding ?? []).map((entry) => ({
      player: input.reporter,
      after_game: entry.afterGame,
      cards_in: entry.cardsIn ?? [],
      cards_out: entry.cardsOut ?? [],
    })),
    log: input.log,
  };
}
