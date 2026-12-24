import type { GameFormat } from "@/types/server";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";
export function tableFormats(): {
  value: GameFormat;
  label: string;
  description: string;
}[] {
  return [
    {
      value: "Standard",
      label: i18n._(msg`New Standard`),
      description: i18n._(msg`60-card constructed, Future Standard sets`),
    },
  ];
}
export const PLAYER_OPTIONS_MATCH = [2, 3, 4] as const;
export const defaultMatchPlayers = (format: GameFormat) =>
  format === "Commander" || format === "PauperCommander" ? 4 : 2;
// Capped at 90s: the engine auto-passes a silent seat after 120s
export const RECONNECT_TIMEOUT_OPTIONS = [30, 60, 90] as const;
export const CREATE_SPLASH_MIN_MS = 1200;
