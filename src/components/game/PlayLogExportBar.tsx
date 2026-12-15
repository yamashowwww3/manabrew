import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  buildMatchLog,
  readSideboardRecords,
  renderMatchLogJson,
  renderMatchLogMarkdown,
} from "@/lib/playLog";
import { recordedGamesForMatch, usePlayLogStore } from "@/stores/usePlayLogStore";
import type { MatchInfo } from "@/types/server";

function download(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function PlayLogExportBar({ match }: { match?: MatchInfo }) {
  const gameCount = usePlayLogStore((state) => state.order.length);
  const [busy, setBusy] = useState(false);
  if (gameCount === 0) return null;

  const build = () =>
    buildMatchLog({
      games: recordedGamesForMatch(match?.match_id),
      matchId: match?.match_id,
      bestOf: match?.best_of,
      score: match?.scores,
      winner: match?.winner,
      sideboarding: readSideboardRecords(
        match?.match_id,
        typeof localStorage === "undefined" ? null : localStorage,
      ),
    });

  const copy = async () => {
    setBusy(true);
    try {
      await navigator.clipboard.writeText(renderMatchLogMarkdown(build()));
      toast.success("プレイログをコピーしました");
    } catch {
      toast.error("コピーに失敗しました。ダウンロードをお試しください");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="absolute left-4 top-4 z-50 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-2 shadow-lg">
      <span className="text-ui-label font-semibold">プレイログ</span>
      <Button size="sm" variant="secondary" disabled={busy} onClick={() => void copy()}>
        コピー
      </Button>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => download("play-log.md", renderMatchLogMarkdown(build()), "text/markdown")}
      >
        Markdown
      </Button>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => download("play-log.json", renderMatchLogJson(build()), "application/json")}
      >
        JSON
      </Button>
    </div>
  );
}
