import { Loader2 } from "lucide-react";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";
interface WaitingForPlayerScreenProps {
  reason: "self" | "opponent";
  secondsLeft: number | null;
  disconnectedNames: string[];
}
export function WaitingForPlayerScreen({
  reason,
  secondsLeft,
  disconnectedNames,
}: WaitingForPlayerScreenProps) {
  const heading = reason === "self" ? i18n._(msg`Connection lost`) : i18n._(msg`Waiting for player…`);
  const detail =
    reason === "self"
      ? i18n._(msg`Reconnecting to the game…`)
      : disconnectedNames.length > 0
        ? i18n._(msg`${disconnectedNames.join(", ")} disconnected. Waiting for them to reconnect…`)
        : i18n._(msg`An opponent disconnected. Waiting for them to reconnect…`);
  const subtext =
    reason === "self"
      ? i18n._(msg`Your choices are paused. We’ll restore the current turn and prompt automatically.`)
      : i18n._(msg`The game will continue from the same turn and prompt after they reconnect.`);
  return (
    <div className="absolute inset-0 z-50 flex min-h-0 flex-col items-center [justify-content:safe_center] gap-4 overflow-y-auto bg-background/90 p-4 text-center [&>*]:shrink-0 [padding-bottom:max(1rem,var(--safe-area-inset-bottom))] [padding-left:max(1rem,var(--safe-area-inset-left))] [padding-right:max(1rem,var(--safe-area-inset-right))] [padding-top:max(1rem,var(--safe-area-inset-top))]">
      <Loader2 className="h-10 w-10 animate-spin text-warning motion-reduce:animate-none" />
      <h2 className="text-2xl font-bold">{heading}</h2>
      <p className="max-w-xl text-ui-body text-muted-foreground">{detail}</p>
      <p className="max-w-xl text-ui-body text-muted-foreground">{subtext}</p>
      {secondsLeft !== null && (
        <p className="text-ui-meta text-muted-foreground">
          {i18n._(msg`Game will be aborted in`)} <span className="font-semibold text-warning">{secondsLeft}s</span>
        </p>
      )}
    </div>
  );
}
