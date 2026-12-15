import { MATCH_TEXT } from "@/lib/matchText";
import { stripUsernameTag } from "@/lib/username";
import type { MatchInfo } from "@/types/server";

export function matchScoreLabel(match: MatchInfo): string {
  const score = match.scores
    .map((entry) => `${stripUsernameTag(entry.username)} ${entry.wins}`)
    .join(" - ");
  return match.winner
    ? `${score} · ${MATCH_TEXT.matchWinner(stripUsernameTag(match.winner))}`
    : `${score} · ${MATCH_TEXT.gameNumber(match.game_number)}`;
}
