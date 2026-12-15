import { MATCH_TEXT } from "@/lib/matchText";
import { matchScoreLabel } from "@/lib/matchScore";
import type { MatchInfo } from "@/types/server";

export function MatchScoreBadge({ match }: { match: MatchInfo }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-background/60 px-2.5 py-1 text-ui-meta font-medium"
      aria-label={MATCH_TEXT.matchScore}
    >
      <span className="text-muted-foreground">BO{match.best_of}</span>
      {matchScoreLabel(match)}
    </span>
  );
}
