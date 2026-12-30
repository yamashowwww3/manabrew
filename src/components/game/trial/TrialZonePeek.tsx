import { useMemo } from "react";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";
import { ZONE_TILE_KEY, zoneLabel } from "@/components/game/game.constants";
import { useLocalPlayerId } from "@/hooks/useLocalPlayerId";
import { usePlayerLabel } from "@/hooks/usePlayerLabel";
import type { TrialLanes } from "@/pixi/board/trialLanes";
import type { CardDto, CardIdentity } from "@/protocol/game";
import { useGameStore } from "@/stores/useGameStore";
import { useRevealedCardsStore } from "@/stores/useRevealedCardsStore";
import { useTrialZonePeekStore } from "@/stores/useTrialZonePeekStore";
import { TrialCardName } from "./TrialCardName";
import { TrialCardThumb } from "./TrialCardThumb";

const LANE_GAP_PX = 6;
const NO_CARDS: CardDto[] = [];

interface PeekEntry {
  identity: CardIdentity;
  count: number;
}

function peekEntries(cards: readonly CardDto[]): PeekEntry[] {
  const entries = new Map<string, PeekEntry>();
  for (const { identity } of [...cards].reverse()) {
    const entry = entries.get(identity.name);
    if (entry) entry.count += 1;
    else entries.set(identity.name, { identity, count: 1 });
  }
  return [...entries.values()];
}

/** More cards get narrower columns, so that the whole zone fits without scrolling. */
function peekGrid(count: number): { columns: number; width: number } {
  if (count <= 12) return { columns: Math.min(count, 6), width: 88 };
  if (count <= 24) return { columns: 8, width: 72 };
  return { columns: Math.max(10, Math.ceil(count / 4)), width: 60 };
}

export function TrialZonePeek({ lanes }: { lanes: TrialLanes }) {
  const peek = useTrialZonePeekStore((s) => s.peek);
  const localId = useLocalPlayerId();
  const playerLabel = usePlayerLabel();
  const player = useGameStore((s) =>
    s.gameView?.players.find((candidate) => candidate.id === peek?.playerId),
  );
  const revealed = useRevealedCardsStore((s) => s.entries);
  const cards = useMemo(() => {
    if (!peek || !player) return NO_CARDS;
    if (peek.zone === ZONE_TILE_KEY.graveyard) return player.graveyard;
    if (peek.zone === ZONE_TILE_KEY.exile) return player.exile;
    return revealed.filter((entry) => entry.ownerId === player.id).map((entry) => entry.card);
  }, [peek, player, revealed]);
  if (!peek || !player || cards.length === 0) return null;
  const entries = peekEntries(cards);
  const { columns, width } = peekGrid(entries.length);
  const mine = player.id === localId;
  const { lands } = mine ? lanes.self : lanes.opponent;
  const top = lands.y + lands.height + LANE_GAP_PX;
  return (
    <section
      className="pointer-events-none absolute z-40 overflow-hidden rounded-xl border border-border bg-card p-2.5 shadow-lg"
      style={{
        right: lanes.self.field.x,
        ...(mine
          ? {
              bottom: `calc(100% - ${lands.y - LANE_GAP_PX}px)`,
              maxHeight: lands.y - LANE_GAP_PX * 2,
            }
          : { top, maxHeight: `calc(100% - ${top + LANE_GAP_PX}px)` }),
      }}
    >
      <h2 className="mb-2 flex items-baseline gap-2 text-ui-label font-bold text-foreground">
        {zoneLabel(peek.zone)}
        <span className="text-ui-meta font-normal text-muted-foreground">
          {playerLabel(player.id, player.name)}
        </span>
        <span className="ml-auto text-ui-meta font-normal text-muted-foreground">
          {i18n._(msg`Cards: ${cards.length}`)}
        </span>
      </h2>
      <ul
        className="grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(${columns}, ${width}px)` }}
      >
        {entries.map(({ identity, count }) => (
          <li key={identity.name} className="relative min-w-0">
            <TrialCardThumb identity={identity} className="w-full" />
            {count > 1 && (
              <span className="absolute right-1 top-1 rounded bg-background px-1.5 text-ui-label font-bold text-foreground">
                ×{count}
              </span>
            )}
            <p className="line-clamp-2 pt-0.5 text-center text-ui-meta leading-tight text-foreground">
              {identity.name ? <TrialCardName name={identity.name} /> : i18n._(msg`Face down`)}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
