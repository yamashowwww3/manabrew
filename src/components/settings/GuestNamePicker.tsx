import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isNameClaimedError, reserveGuestName } from "@/lib/guestName";
import { stripUsernameTag } from "@/lib/username";
import { usePreferencesStore } from "@/stores/usePreferencesStore";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";
export function GuestNamePicker() {
  const serverUsername = usePreferencesStore((s) => s.serverUsername);
  const [name, setName] = useState(stripUsernameTag(serverUsername));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const base = name.trim();
  const dirty = base.length > 0 && base !== stripUsernameTag(serverUsername);
  async function save() {
    if (!base) return;
    setBusy(true);
    setError(null);
    try {
      await reserveGuestName(base);
      toast.success(i18n._(msg`Username updated`));
    } catch (err) {
      setError(
        isNameClaimedError(err)
          ? i18n._(msg`That name is already claimed. Pick another.`)
          : err instanceof Error
            ? err.message
            : i18n._(msg`Could not update username`),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-2">
      <Label htmlFor="guest-username">{i18n._(msg`Username`)}</Label>
      <div className="flex flex-wrap items-center [&>input]:min-w-0 [&>input]:flex-1 gap-2">
        <Input
          id="guest-username"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && dirty) void save();
          }}
          placeholder={`Player1`}
        />
        <Button variant="primary" size="sm" disabled={busy || !dirty} onClick={() => void save()}>
          {busy ? i18n._(msg`Saving…`) : i18n._(msg`Save`)}
        </Button>
      </div>
      {error && <p className="text-ui-meta text-destructive">{error}</p>}
      <p className="text-ui-meta text-muted-foreground">{i18n._(msg`Playing as a guest.`)}</p>
    </div>
  );
}
