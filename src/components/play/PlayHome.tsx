import { Swords, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { UpdateCallout } from "@/components/layout/UpdateCallout";
import { FeatureTile } from "@/components/play/FeatureTile";
import { NicknameAccountCard } from "@/components/play/NicknameAccountCard";
import { PlayDeckShelf } from "@/components/play/PlayDeckShelf";
import { PlayModeArt } from "@/components/play/PlayModeArt";
import { PlayHomeLinks } from "@/components/play/PlayHomeLinks";
import { RejoinMatchCard } from "@/components/play/RejoinMatchCard";
import { useQuickPlay } from "@/hooks/useQuickPlay";
import { useIsShortScreen } from "@/hooks/useBreakpoints";
import { peekActiveGameSession } from "@/lib/activeGameSession";
import { APP_NAME, ROUTES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { relayUsername } from "@/lib/relayUsername";
import { usePreferencesStore } from "@/stores/usePreferencesStore";
import { useAuthStore } from "@/stores/useAuthStore";
import { useServerStore } from "@/stores/useServerStore";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";
function playModes() {
  return [
  {
    to: ROUTES.PLAY_OFFLINE_CONSTRUCTED,
    label: i18n._(msg`Singleplayer`),
    desc: i18n._(msg`Choose your decks and play against the AI at your own pace.`),
    icon: Swords,
    art: <PlayModeArt variant="single" />,
    artClassName: "h-44 w-44 sm:h-52 sm:w-52 -mr-2",
    tone: "primary",
  },
  {
    to: ROUTES.LOBBY,
    label: i18n._(msg`Multiplayer`),
    desc: i18n._(msg`Join an open table or create a room for your group.`),
    icon: Users,
    art: <PlayModeArt variant="multi" />,
    artClassName: "h-44 w-44 sm:h-52 sm:w-52 -mr-2",
    tone: "secondary",
  },
  ];
}
export function PlayHome() {
  const { quickPlay, quickPlayCommunity, pendingDeckId } = useQuickPlay();
  const compact = useIsShortScreen();
  const [resumeSession, setResumeSession] = useState(peekActiveGameSession);
  const resumePending = resumeSession !== null;
  const connected = useServerStore((state) => state.connected);
  const connecting = useServerStore((state) => state.connecting);
  const connectionError = useServerStore((state) => state.error);
  const switchingRelay = useServerStore((state) => state.switchingRelay);
  const rooms = useServerStore((state) => state.rooms);
  const players = useServerStore((state) => state.players);
  const connectPreferred = useServerStore((state) => state.connectPreferred);
  const listRooms = useServerStore((state) => state.listRooms);
  const listPlayers = useServerStore((state) => state.listPlayers);
  const serverUsername = usePreferencesStore((state) => state.serverUsername);
  const accountHandle = useAuthStore((s) =>
    s.status === "signedIn" ? (s.account?.handle ?? null) : null,
  );
  const openTables = rooms.filter(
    (room) => room.status === "Lobby" && room.engine !== "Manabrew",
  ).length;
  const searching = players.filter((player) => (player.searching_brackets?.length ?? 0) > 0).length;
  const lobbyTeaser =
    connected && (openTables > 0 || players.length > 0)
      ? [
          openTables === 1
            ? i18n._(msg`${openTables} table open`)
            : i18n._(msg`${openTables} tables open`),
          i18n._(msg`${players.length} online`),
          ...(searching > 0 ? [i18n._(msg`${searching} finding a match`)] : []),
        ].join(" · ")
      : null;
  useEffect(() => {
    const name = relayUsername();
    if (
      !resumePending &&
      !connected &&
      !connecting &&
      !connectionError &&
      !switchingRelay &&
      name
    ) {
      void connectPreferred(name);
    }
  }, [
    connectPreferred,
    connected,
    connecting,
    connectionError,
    switchingRelay,
    resumePending,
    serverUsername,
    accountHandle,
  ]);
  useEffect(() => {
    if (!connected || resumePending) return;
    listRooms();
    listPlayers();
    const id = setInterval(() => {
      listRooms();
      listPlayers();
    }, 5000);
    return () => clearInterval(id);
  }, [connected, listPlayers, listRooms, resumePending]);
  return (
    <div className="relative h-full min-h-0 overflow-hidden">
      {/* Seigaiha (青海波) wave pattern + hinomaru disc, purely decorative. */}
      <svg
        aria-hidden
        className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 text-primary opacity-[0.13]"
        viewBox="0 0 200 200"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      >
        {[92, 74, 56, 38, 20].map((r) => (
          <circle key={r} cx="150" cy="50" r={r} />
        ))}
        {[92, 74, 56, 38].map((r) => (
          <circle key={`b${r}`} cx="60" cy="120" r={r} />
        ))}
      </svg>
      <div
        aria-hidden
        className="pointer-events-none absolute right-10 top-10 hidden h-16 w-16 rounded-full bg-primary opacity-90 ring-4 ring-brand-accent/35 lg:block"
      />
      <div className="relative z-10 h-full overflow-y-auto pb-[max(0px,calc(100dvh-var(--visual-viewport-height)-var(--visual-viewport-top)))]">
        <div
          className={cn(
            "flex min-h-full w-full flex-col gap-6 px-4 py-6 sm:gap-7 sm:px-6 sm:py-9 lg:px-8",
            compact && "gap-3 py-3 sm:gap-3 sm:py-3",
          )}
        >
          <header className={cn("max-w-xl sm:pt-2", compact && "sm:pt-0")}>
            <p className="mb-2 flex items-center gap-2 text-ui-label font-bold tracking-[0.2em] text-primary">
              <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-full bg-primary" />
              {APP_NAME}
            </p>
            <h1
              className={cn(
                "font-serif text-3xl font-semibold tracking-tight text-foreground sm:text-4xl",
                compact && "text-2xl sm:text-2xl",
              )}
            >
              {i18n._(msg`Ready to play?`)}
            </h1>
            <p
              className={cn(
                "mt-2 text-ui-body leading-relaxed text-muted-foreground",
                compact && "mt-1 text-ui-body",
              )}
            >
              {i18n._(msg`Start a match your way, or open a deck from your collection.`)}
            </p>
          </header>

          <UpdateCallout />

          {!resumePending && <NicknameAccountCard />}

          {resumeSession && (
            <RejoinMatchCard session={resumeSession} onAbandoned={() => setResumeSession(null)} />
          )}

          <div
            className={cn(
              "flex flex-col gap-4 motion-safe:animate-onboard-fade-up sm:gap-5",
              resumePending && "hidden",
            )}
          >
            <section aria-label={i18n._(msg`Play modes`)} className="grid gap-4 md:grid-cols-2">
              {playModes().map(({ to, label, desc, icon, art, artClassName, tone }) => (
                <FeatureTile
                  key={to}
                  to={to}
                  label={label}
                  desc={desc}
                  icon={icon}
                  art={art}
                  artClassName={artClassName}
                  tone={tone}
                  size="lg"
                  compact={compact}
                  footer={
                    to === ROUTES.LOBBY && lobbyTeaser ? (
                      <span className="mt-1.5 flex items-center gap-1.5 text-ui-meta font-medium text-primary">
                        <span className="relative flex h-1.5 w-1.5">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60" />
                          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-primary" />
                        </span>
                        {lobbyTeaser}
                      </span>
                    ) : undefined
                  }
                />
              ))}
            </section>
          </div>

          <div
            className={cn("motion-safe:animate-onboard-fade-up", resumePending && "hidden")}
            style={{ animationDelay: "80ms" }}
          >
            <PlayDeckShelf
              onPlay={quickPlay}
              onPlayCommunity={quickPlayCommunity}
              pendingDeckId={pendingDeckId}
            />
          </div>

          <div
            className={cn(
              "mt-auto flex flex-col gap-6 motion-safe:animate-onboard-fade-up sm:gap-8",
              resumePending && "hidden",
            )}
            style={{ animationDelay: "200ms" }}
          >
            <PlayHomeLinks />
          </div>
        </div>
      </div>
    </div>
  );
}
