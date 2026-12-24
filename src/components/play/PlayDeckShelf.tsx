import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { DeckTextWorkspace } from "@/components/editor/DeckTextWorkspace";
import { NewDeckChoiceDialog } from "@/components/editor/NewDeckChoiceDialog";
import { useDeckTextImport } from "@/components/editor/useDeckTextImport";
import { CommunityDeckShelf } from "@/components/play/CommunityDeckShelf";
import { OwnedDeckShelf } from "@/components/play/OwnedDeckShelf";
import { Button } from "@/components/ui/button";
import { isFeatureEnabled } from "@/featureFlags";
import { useAccountDecks } from "@/hooks/useAccountDecks";
import { useOwnedDecks } from "@/hooks/useOwnedDecks";
import { DEFAULT_DECK_NAME, ROUTES } from "@/lib/constants";
import { useDeckStore } from "@/stores/useDeckStore";
import { usePreferencesStore } from "@/stores/usePreferencesStore";
import type { SavedDeck } from "@/stores/useDeckStore";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";
interface PlayDeckShelfProps {
  onPlay: (savedDeckId: string) => void;
  onPlayCommunity: (entryId: string) => void;
  pendingDeckId: string | null;
}
export function PlayDeckShelf({
  onPlay,
  onPlayCommunity,
  pendingDeckId,
}: PlayDeckShelfProps) {
  const navigate = useNavigate();
  const allOwnedDecks = useOwnedDecks();
  const loadAccountDeck = useDeckStore((state) => state.loadAccountDeck);
  const lastPlayedDeckId = usePreferencesStore((state) => state.lastPlayedDeckId);
  const lastPlayedAtByDeck = usePreferencesStore((state) => state.lastPlayedAtByDeck);
  usePreferencesStore((state) => state.ironsmithRuntimeEnabled);
  const [choiceOpen, setChoiceOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [communityOpen, setCommunityOpen] = useState(true);
  const importDeckText = useDeckTextImport();
  const hubEnabled = isFeatureEnabled("deckHub");
  const {
    details: accountDeckDetails,
    error: accountDecksError,
    available: accountDecksAvailable,
    signedIn: accountDecksSignedIn,
    refresh: refreshAccountDecks,
  } = useAccountDecks();
  const ownedDecks = allOwnedDecks
    .filter((savedDeck) => !savedDeck.deck.draft)
    .sort(
      (a, b) => (lastPlayedAtByDeck[b.id] ?? b.savedAt) - (lastPlayedAtByDeck[a.id] ?? a.savedAt),
    );
  const presetKeyByDeckId = Object.fromEntries(
    ownedDecks.map((deck) => [
      deck.id,
      hubEnabled && deck.accountDeckId
        ? accountDeckDetails[deck.accountDeckId]?.derivedFromPresetKey
        : undefined,
    ]),
  );
  function materializeDeck(saved: SavedDeck) {
    return saved.accountDeckId
      ? loadAccountDeck(saved.accountDeckId, saved.accountVersionNo ?? 1, saved.deck)
      : saved.id;
  }
  function openDeck(saved: SavedDeck) {
    const id = materializeDeck(saved);
    navigate(
      { pathname: ROUTES.DECK_EDITOR, search: `?deck=${encodeURIComponent(id)}` },
      { state: { deckEditorFromList: true } },
    );
  }
  function buildFromScratch() {
    setChoiceOpen(false);
    const store = useDeckStore.getState();
    store.clearDeck();
    store.setDeckName(DEFAULT_DECK_NAME);
    navigate(ROUTES.DECK_EDITOR, { state: { directToEditor: true } });
  }
  async function importDeck(
    ...args: Parameters<ReturnType<typeof useDeckTextImport>>
  ): Promise<void> {
    const id = await importDeckText(...args);
    navigate(
      { pathname: ROUTES.DECK_EDITOR, search: `?deck=${encodeURIComponent(id)}` },
      { state: { deckEditorFromList: true } },
    );
  }
  function openCommunityDeck(id: string) {
    navigate(`${ROUTES.HUB}?deck=${encodeURIComponent(id)}&source=community`);
  }
  function openCommunityAuthor(author: string) {
    navigate(`${ROUTES.HUB}?q=${encodeURIComponent(author)}&source=community`);
  }
  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-border/70 bg-background/80 p-5 shadow-xl backdrop-blur-md sm:p-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-serif text-2xl font-semibold tracking-tight sm:text-3xl">{i18n._(msg`My Decks`)}</h2>
        <div className="flex flex-wrap items-center gap-2">
          {ownedDecks.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => setChoiceOpen(true)}>
              <Plus className="h-4 w-4" />
              {i18n._(msg`Build / Import`)}
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => navigate(ROUTES.DECK_EDITOR)}>
            {i18n._(msg`View All`)}
          </Button>
        </div>
      </div>

      {accountDecksAvailable && accountDecksSignedIn && accountDecksError && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-ui-meta text-destructive">
          <span className="min-w-0 flex-1">{accountDecksError}</span>
          <Button variant="outline" size="sm" onClick={() => void refreshAccountDecks()}>
            {i18n._(msg`Retry`)}
          </Button>
        </div>
      )}

      <div className="space-y-5">
        <OwnedDeckShelf
          decks={ownedDecks}
          lastPlayedDeckId={lastPlayedDeckId}
          presetKeyByDeckId={presetKeyByDeckId}
          pendingDeckId={pendingDeckId}
          onAddDeck={() => setChoiceOpen(true)}
          onOpenDeck={openDeck}
          onPlayDeck={(deck) => onPlay(materializeDeck(deck))}
          onViewPreset={(presetKey) =>
            navigate(`${ROUTES.HUB}?deck=${encodeURIComponent(presetKey)}&source=presets`)
          }
        />
        {hubEnabled && (
          <CommunityDeckShelf
            open={communityOpen}
            onOpenChange={setCommunityOpen}
            onOpenDeck={openCommunityDeck}
            onAuthorClick={openCommunityAuthor}
            onPlayDeck={onPlayCommunity}
            pendingDeckId={pendingDeckId}
          />
        )}
      </div>

      <NewDeckChoiceDialog
        open={choiceOpen}
        onOpenChange={setChoiceOpen}
        onImport={() => {
          setChoiceOpen(false);
          setImportOpen(true);
        }}
        onFromScratch={buildFromScratch}
      />
      <DeckTextWorkspace open={importOpen} onOpenChange={setImportOpen} onImport={importDeck} />
    </section>
  );
}
