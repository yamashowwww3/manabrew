import { useCallback, useState } from "react";
import { toast } from "sonner";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";
import { shareReplay } from "@/lib/replayCapture";

/** Makes the link of the match that just ended and puts it on the clipboard. */
export function useShareReplay(gameId: string | undefined, matchId: string | undefined) {
  const [sharing, setSharing] = useState(false);
  const share = useCallback(async () => {
    if (!gameId) return;
    setSharing(true);
    try {
      const url = await shareReplay(gameId, matchId);
      try {
        await navigator.clipboard.writeText(url);
        toast.success(i18n._(msg`Replay link copied`), { description: url });
      } catch {
        toast.success(i18n._(msg`Replay link`), { description: url, duration: 30_000 });
      }
    } catch (error) {
      console.warn("[replay] could not be shared", error);
      toast.error(i18n._(msg`The replay link could not be made. Try again.`));
    } finally {
      setSharing(false);
    }
  }, [gameId, matchId]);
  return { sharing, share };
}
