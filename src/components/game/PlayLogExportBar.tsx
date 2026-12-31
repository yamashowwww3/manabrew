import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { submitMatchReport } from "@/api/matchReportApi";
import { buildMatchReport, decklistText, type MatchReportPlayer } from "@/lib/matchReport";
import { publishReplay } from "@/lib/replayCapture";
import {
  buildMatchLog,
  readSideboardRecords,
  renderMatchLogJson,
  renderMatchLogMarkdown,
} from "@/lib/playLog";
import { recordedGamesForMatch, usePlayLogStore } from "@/stores/usePlayLogStore";
import { useGameStore } from "@/stores/useGameStore";
import { useNicknameAccountStore } from "@/stores/useNicknameAccountStore";
import { useTrialBoard } from "@/hooks/useTrialBoard";
import { useServerStore } from "@/stores/useServerStore";
import { stripUsernameTag } from "@/lib/username";
import { cn } from "@/lib/utils";
import type { SideboardDiff } from "@/lib/sideboard";
import type { MatchInfo } from "@/types/server";

function download(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function PlayLogExportBar({
  match,
  sideboardDiff,
}: {
  match?: MatchInfo;
  sideboardDiff?: SideboardDiff | null;
}) {
  const singlePlayer = useGameStore((s) => s.singlePlayerSetup !== null);
  const trialBoard = useTrialBoard();
  const gameCount = usePlayLogStore((state) => state.order.length);
  const [busy, setBusy] = useState(false);
  const [reportStatus, setReportStatus] = useState<"idle" | "sent" | "failed">("idle");
  const submittedKey = useRef<string | null>(null);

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

  useEffect(() => {
    try {
      if (gameCount === 0) return;
      // Reported after every game and every sideboarding, not only once the match
      // is decided, so a match that is left halfway is still on record.
      if (match && match.games.length === 0) return;
      const log = build();
      const server = useServerStore.getState();
      const account = useNicknameAccountStore.getState();
      const single = useGameStore.getState().singlePlayerSetup;
      const roomPlayers = server.currentRoom?.players ?? [];
      const isBot = Boolean(single) || roomPlayers.some((player) => player.is_bot);
      const names = (log.players ?? []).length > 0 ? [...log.players] : [];
      const reporter =
        server.username && names.includes(server.username)
          ? server.username
          : single
            ? (names[0] ?? account.nickname ?? "")
            : (account.nickname ?? server.username ?? names[0] ?? "");
      if (!reporter) return;
      if (names.length === 0) names.push(reporter);
      const players: MatchReportPlayer[] = names.map((name, index) => {
        const roomPlayer = roomPlayers.find((player) => player.username === name);
        const deckInfo = (server.playerDecks ?? []).find((player) => player.username === name);
        const singleDeck = single?.seats?.[index]?.deck;
        const isReporter = name === reporter || (Boolean(single) && index === 0);
        const includeDecklist = isReporter || isBot;
        return {
          name,
          deck_name:
            deckInfo?.deck_name ?? singleDeck?.name ?? roomPlayer?.selected_deck_name ?? "",
          decklist: includeDecklist ? decklistText(deckInfo?.deck ?? singleDeck?.sourceDeck) : "",
          is_bot: Boolean(single && index > 0) || Boolean(roomPlayer?.is_bot),
        };
      });
      // File under display names, not the engine's "You" seat label or the
      // @1234 username tag, so records read as who actually played.
      const displayName =
        account.nickname ??
        (server.username ? stripUsernameTag(server.username) : null) ??
        stripUsernameTag(reporter);
      const nameMap: Record<string, string> = {};
      for (const name of [...names, reporter]) {
        const mapped = name === "You" ? displayName : stripUsernameTag(name);
        if (mapped && mapped !== name) nameMap[name] = mapped;
      }
      const payload = buildMatchReport({
        log,
        reporter,
        players,
        isBot,
        nameMap,
        format: server.currentRoom?.format?.toLowerCase() ?? single?.formatId ?? "standard",
      });
      if (!payload) return;
      const progress = match
        ? `:${match.games.length}:${log.sideboarding.length}:${match.winner ?? ""}`
        : "";
      const dedupeKey = `manabrew:match-report-sent:${payload.match_key}:${payload.reporter}${progress}`;
      if (submittedKey.current === dedupeKey) return;
      try {
        if (localStorage.getItem(dedupeKey)) {
          setReportStatus("sent");
          return;
        }
      } catch {
        // storage is best-effort
      }
      submittedKey.current = dedupeKey;
      // The link shows the reporter's hand, so it waits until the match is decided.
      const lastGame = recordedGamesForMatch(match?.match_id).at(-1);
      const replay =
        !isBot && lastGame && (!match || match.winner)
          ? publishReplay(lastGame.gameId, match?.match_id)
          : Promise.resolve(null);
      void replay
        .then((url) => {
          const own = payload.players.find((player) => player.name === payload.reporter);
          if (url && own) own.replay_url = url;
          return submitMatchReport(payload, account.token);
        })
        .then(() => {
          try {
            localStorage.setItem(dedupeKey, new Date().toISOString());
          } catch {
            // storage is best-effort
          }
          setReportStatus("sent");
        })
        .catch(() => {
          submittedKey.current = null;
          setReportStatus("failed");
        });
    } catch {
      setReportStatus("failed");
    }
    // build reads current stores; run once per step the match has reached
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameCount, match?.match_id, match?.games.length, match?.winner, sideboardDiff]);

  if (gameCount === 0) return null;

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
    <div
      className={cn(
        "absolute z-50 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-2 shadow-lg",
        !trialBoard ? "left-4 top-4" : singlePlayer ? "right-40 top-1" : "right-52 top-1",
      )}
    >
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
      {reportStatus === "sent" && <span className="text-ui-meta">集計に送信済み</span>}
      {reportStatus === "failed" && (
        <span className="text-ui-meta">集計への送信に失敗（ログ書き出しは使えます）</span>
      )}
    </div>
  );
}
