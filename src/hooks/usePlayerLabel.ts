import { useCallback } from "react";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";
import { useLocalPlayerId } from "@/hooks/useLocalPlayerId";
import { stripUsernameTag } from "@/lib/username";
import { useGameStore } from "@/stores/useGameStore";

/** The name a game against the computer gives the person playing. */
const SOLO_PLAYER_NAME = "You";

/** "You" for the local seat, except in a replay, whose viewer may be anyone. */
export function usePlayerLabel(): (id: string | undefined, name: string | undefined) => string {
  const localId = useLocalPlayerId();
  const replay = useGameStore((s) => s.isReplay);
  return useCallback(
    (id, name) =>
      (!replay && id && id === localId) || name === SOLO_PLAYER_NAME
        ? i18n._(msg`You`)
        : stripUsernameTag(name ?? ""),
    [localId, replay],
  );
}
