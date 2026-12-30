import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";
import { fetchReplay } from "@/api/replayApi";
import { ReplayControls } from "@/components/replay/ReplayControls";
import { useReplayPlayer } from "@/hooks/useReplayPlayer";
import { ROUTES } from "@/lib/constants";
import { unpackReplay, type ReplayGame } from "@/lib/replay";
import { useGameStore } from "@/stores/useGameStore";
import Game from "@/views/Game";

function ReplayBoard({ games }: { games: ReplayGame[] }) {
  const [selected, setSelected] = useState(0);
  const player = useReplayPlayer(games[selected]!);
  const instance = useGameStore((s) => (s.isReplay && s.gameView ? s.gameInstanceId : null));
  return (
    <div className="relative h-full min-h-0 no-scrollbar">
      {instance && <Game key={instance} />}
      <ReplayControls games={games} selected={selected} onSelect={setSelected} player={player} />
    </div>
  );
}

export default function Replay() {
  const { replayId = "" } = useParams();
  return <LoadedReplay key={replayId} replayId={replayId} />;
}

function LoadedReplay({ replayId }: { replayId: string }) {
  const [games, setGames] = useState<ReplayGame[] | null>(null);
  const [problem, setProblem] = useState<"missing" | "failed" | null>(null);
  useEffect(() => {
    let active = true;
    void (async () => {
      const payloads = await fetchReplay(replayId);
      const found = payloads && (await Promise.all(payloads.map(unpackReplay)));
      if (!active) return;
      if (found?.length) setGames(found);
      else setProblem("missing");
    })().catch((error: unknown) => {
      console.warn("[replay] could not be opened", error);
      if (active) setProblem("failed");
    });
    return () => {
      active = false;
    };
  }, [replayId]);

  if (games) return <ReplayBoard games={games} />;
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 text-ui-body">
      <p>
        {problem === "missing"
          ? i18n._(msg`This replay does not exist.`)
          : problem === "failed"
            ? i18n._(msg`The replay could not be loaded. Reload the page to try again.`)
            : i18n._(msg`Loading the replay...`)}
      </p>
      {problem && (
        <Link to={ROUTES.LOBBY} className="text-primary hover:underline">
          {i18n._(msg`Go to the lobby`)}
        </Link>
      )}
    </div>
  );
}
