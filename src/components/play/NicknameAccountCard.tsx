import { UserRound } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ACCOUNT_TEXT } from "@/lib/matchText";
import { refreshServerDecks } from "@/lib/serverDeckSync";
import { cn } from "@/lib/utils";
import { accountErrorMessage, useNicknameAccountStore } from "@/stores/useNicknameAccountStore";

type AccountMode = "login" | "register";

export function NicknameAccountCard() {
  const nickname = useNicknameAccountStore((state) => state.nickname);
  const token = useNicknameAccountStore((state) => state.token);
  const syncError = useNicknameAccountStore((state) => state.syncError);
  const login = useNicknameAccountStore((state) => state.login);
  const register = useNicknameAccountStore((state) => state.register);
  const logout = useNicknameAccountStore((state) => state.logout);
  const [mode, setMode] = useState<AccountMode>("register");
  const [nicknameInput, setNicknameInput] = useState("");
  const [pinInput, setPinInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const nicknameId = useId();
  const pinId = useId();

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmedNickname = nicknameInput.trim();
    if (!trimmedNickname) {
      setError(ACCOUNT_TEXT.nicknameRequired);
      return;
    }
    if (!pinInput) {
      setError(ACCOUNT_TEXT.pinRequired);
      return;
    }
    if (mode === "register" && pinInput.length < 4) {
      setError(ACCOUNT_TEXT.pinTooShort);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (mode === "register") await register(trimmedNickname, pinInput);
      else await login(trimmedNickname, pinInput);
      setPinInput("");
      const signedInNickname = useNicknameAccountStore.getState().nickname ?? trimmedNickname;
      toast.success(
        mode === "register"
          ? ACCOUNT_TEXT.registerDone(signedInNickname)
          : ACCOUNT_TEXT.loginDone(signedInNickname),
      );
      await refreshServerDecks();
    } catch (cause) {
      setError(accountErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await refreshServerDecks();
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <section
      aria-label={ACCOUNT_TEXT.title}
      className="rounded-lg border border-brand-accent/25 bg-brand-accent-muted/60 p-3 backdrop-blur-md dark:border-border/60 dark:bg-background/60 sm:p-4"
    >
      <div className="flex items-start gap-3">
        <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent-foreground dark:text-primary" />
        <div className="min-w-0 flex-1">
          <p className="text-ui-body font-semibold">{ACCOUNT_TEXT.title}</p>
          {token && nickname ? (
            <>
              <p className="mt-1 text-ui-body">{ACCOUNT_TEXT.loggedInAs(nickname)}</p>
              <p className="mt-1 text-ui-body text-muted-foreground">
                {ACCOUNT_TEXT.decksSynced}
              </p>
              {syncError && (
                <p className="mt-2 text-ui-body text-destructive" role="alert">
                  {syncError}
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void handleRefresh()}
                  disabled={refreshing}
                >
                  {refreshing ? ACCOUNT_TEXT.refreshing : ACCOUNT_TEXT.refreshDecks}
                </Button>
                <Button variant="ghost" size="sm" onClick={logout}>
                  {ACCOUNT_TEXT.logout}
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="mt-1 text-ui-body text-muted-foreground">
                {ACCOUNT_TEXT.description}
              </p>
              <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={ACCOUNT_TEXT.title}>
                <Button
                  type="button"
                  variant={mode === "register" ? "selected" : "outline"}
                  size="sm"
                  aria-pressed={mode === "register"}
                  onClick={() => {
                    setMode("register");
                    setError(null);
                  }}
                >
                  {ACCOUNT_TEXT.register}
                </Button>
                <Button
                  type="button"
                  variant={mode === "login" ? "selected" : "outline"}
                  size="sm"
                  aria-pressed={mode === "login"}
                  onClick={() => {
                    setMode("login");
                    setError(null);
                  }}
                >
                  {ACCOUNT_TEXT.login}
                </Button>
              </div>
              <form
                className="mt-3 grid max-w-md gap-3 sm:grid-cols-2"
                onSubmit={(event) => void handleSubmit(event)}
              >
                <div className="space-y-1">
                  <Label htmlFor={nicknameId}>{ACCOUNT_TEXT.nickname}</Label>
                  <Input
                    id={nicknameId}
                    value={nicknameInput}
                    onChange={(event) => setNicknameInput(event.target.value)}
                    placeholder={ACCOUNT_TEXT.nicknamePlaceholder}
                    autoComplete="username"
                    maxLength={32}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={pinId}>{ACCOUNT_TEXT.pin}</Label>
                  <Input
                    id={pinId}
                    type="password"
                    value={pinInput}
                    onChange={(event) => setPinInput(event.target.value)}
                    placeholder={ACCOUNT_TEXT.pinPlaceholder}
                    autoComplete={mode === "register" ? "new-password" : "current-password"}
                  />
                </div>
                <p
                  className={cn(
                    "text-ui-meta leading-relaxed text-muted-foreground sm:col-span-2",
                    mode === "register" && "font-medium text-foreground",
                  )}
                >
                  {ACCOUNT_TEXT.pinWarning}
                </p>
                {error && (
                  <p className="text-ui-body text-destructive sm:col-span-2" role="alert">
                    {error}
                  </p>
                )}
                <div className="sm:col-span-2">
                  <Button type="submit" variant="primary" size="sm" disabled={busy}>
                    {busy
                      ? ACCOUNT_TEXT.submitting
                      : mode === "register"
                        ? ACCOUNT_TEXT.register
                        : ACCOUNT_TEXT.login}
                  </Button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
