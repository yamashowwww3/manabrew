import { stripUsernameTag } from "@/lib/username";
import { matchScoreLabel } from "@/lib/matchScore";
import type { RoomInfo } from "@/types/server";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";

const PLAYER_STATUS = {
  get Deciding() {
    return i18n._(msg`Deciding`);
  },
  get ChoosingDeck() {
    return i18n._(msg`Choosing a deck`);
  },
  get Ready() {
    return i18n._(msg`Ready`);
  },
  get ConcedeMatch() {
    return i18n._(msg`Conceded the match`);
  },
} as const;

export function postGameStatus(
  room: RoomInfo | null,
  username: string | null,
  playerOrder: string[],
  connected: boolean,
) {
  const playerStatuses: Record<string, string> = {};
  const rematchRequests: string[] = [];
  const rematch = room?.rematch;
  for (const [index, name] of playerOrder.entries()) {
    const seat = room?.players.find((player) => player.username === name);
    const choice = rematch?.players.find((player) => player.username === name);
    if (
      room?.status === "Finished" &&
      !rematch?.cancelled &&
      seat?.connected &&
      name !== username &&
      choice?.intent === "Ready"
    ) {
      rematchRequests.push(`player-${index}`);
    }
    playerStatuses[`player-${index}`] = !seat
      ? i18n._(msg`Left`)
      : !seat.connected
        ? i18n._(msg`Disconnected`)
        : seat.is_bot
          ? i18n._(msg`Ready`)
          : choice
            ? PLAYER_STATUS[choice.intent]
            : i18n._(msg`Deciding`);
  }
  if (!connected) {
    return {
      playerStatuses,
      rematchRequests: [],
      statusMessage: i18n._(msg`Reconnecting to the table…`),
      ready: false,
    };
  }
  if (!room) {
    return {
      playerStatuses,
      rematchRequests,
      statusMessage: i18n._(msg`The table closed. Return Home to start a new game.`),
      ready: false,
    };
  }
  const ready =
    rematch?.players.some((player) => player.username === username && player.intent === "Ready") ??
    false;
  const match = room.match_info;
  if (match?.winner && room.status === "Finished") {
    return {
      playerStatuses,
      rematchRequests: [],
      statusMessage: matchScoreLabel(match),
      ready: false,
    };
  }
  if (rematch?.cancelled) {
    const left = rematch.players
      .filter((player) => !room.players.some((seat) => seat.username === player.username))
      .map((player) => stripUsernameTag(player.username));
    return {
      playerStatuses,
      rematchRequests,
      statusMessage: left.length
        ? i18n._(
            msg`${new Intl.ListFormat(i18n.locale).format(left)} left the table. Choose another deck to return to table setup and agree on the next game.`,
          )
        : i18n._(
            msg`The roster changed. Choose another deck to return to table setup and agree on the next game.`,
          ),
      ready: false,
    };
  }
  if (room.status !== "Finished" || !rematch) {
    return {
      playerStatuses,
      rematchRequests,
      statusMessage:
        room.status === "InGame"
          ? i18n._(msg`Waiting for the host to finish the game…`)
          : i18n._(
              msg`Rematches are unavailable at this table. Update the host and server to play again.`,
            ),
      ready: false,
    };
  }
  const others = rematch.players.filter((player) => player.username !== username);
  const waiting = others
    .filter((player) => {
      const seat = room.players.find((candidate) => candidate.username === player.username);
      return player.intent !== "Ready" || !seat?.connected;
    })
    .map((player) => player.username);
  for (const seat of room.players) {
    if (seat.is_bot && !seat.connected) waiting.push(seat.username);
  }
  const waitingNames = new Intl.ListFormat(i18n.locale).format(waiting.map(stripUsernameTag));
  return {
    playerStatuses,
    rematchRequests,
    statusMessage: [
      match ? matchScoreLabel(match) : null,
      waitingNames
        ? i18n._(msg`Waiting on ${waitingNames}`)
        : ready
          ? i18n._(msg`Everyone is ready. Waiting for the host to start the next game…`)
          : i18n._(msg`Everyone else is ready. Choose how you want to play again.`),
    ]
      .filter(Boolean)
      .join(" · "),
    ready,
  };
}
