import { useId } from "react";
import { Button } from "@/components/ui/button";
import { DeckPickerList } from "./DeckPickerList";
import { DeckSelectionCard } from "./DeckSelectionCard";
import { SavedDeckPickerSection } from "./SavedDeckPickerSection";
import { cn } from "@/lib/utils";
import type { DeckSelectionModel } from "./useDeckSelection";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";

export function DeckSelectionList({ model }: { model: DeckSelectionModel }) {
  const {
    selectedDeck,
    deckSearch,
    setDeckSearch,
    denseDecks,
    isTouch,
    hubDecks,
    hubSearchResults,
    loadedHubDecks,
    loadingHubDeckId,
    previousDeckEntry,
    filteredUserDecks,
    filteredPresetEntries,
    searchLower,
    validateDeck,
    validateHubDeck,
    selectDeck,
    selectHubDeck,
    handleCreate,
    disabled,
  } = model;
  const sectionId = useId();
  const myDecksId = `${sectionId}-my-decks`;
  const communityId = `${sectionId}-community`;
  const presetsId = `${sectionId}-presets`;
  const previousDeckValidation = previousDeckEntry ? validateDeck(previousDeckEntry) : undefined;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DeckPickerList
        search={deckSearch}
        onSearchChange={setDeckSearch}
        sections={[
          { id: myDecksId, label: i18n._(msg`My Decks`) },
          ...(hubDecks.enabled ? [{ id: communityId, label: i18n._(msg`Community`) }] : []),
          { id: presetsId, label: i18n._(msg`Presets`) },
        ]}
      >
        {previousDeckEntry && previousDeckValidation && (
          <div className="p-4 pb-0 pt-2">
            <SectionLabel>{i18n._(msg`Assigned deck`)}</SectionLabel>
            <div className="mt-3 grid gap-3 grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))]">
              <DeckSelectionCard
                name={previousDeckEntry.name}
                badge={previousDeckEntry.badge}
                labels={previousDeckEntry.labels}
                cards={previousDeckEntry.cards}
                cover={previousDeckEntry.cover}
                isPreset={previousDeckEntry.isPreset}
                isSelected={selectedDeck === previousDeckEntry.id}
                isLegal={previousDeckValidation.legal}
                validationError={previousDeckValidation.errors[0]}
                dense={denseDecks}
                isTouch={isTouch}
                disabled={disabled}
                onSelect={() => selectDeck(previousDeckEntry.id)}
                onActivate={() =>
                  void handleCreate(previousDeckEntry, previousDeckEntry.commanderName)
                }
              />
            </div>
          </div>
        )}
        <SavedDeckPickerSection
          headingId={myDecksId}
          emptyMessage={
            filteredUserDecks.length
              ? undefined
              : searchLower
                ? i18n._(msg`No saved decks match your search.`)
                : i18n._(msg`No saved decks. Build one in the Deck Editor.`)
          }
        >
          {filteredUserDecks.map((d) => {
            const validation = validateDeck(d);
            return (
              <DeckSelectionCard
                key={d.id}
                name={d.name}
                badge={d.badge}
                labels={d.labels}
                cards={d.cards}
                cover={d.cover}
                isPreset={d.isPreset}
                isSelected={selectedDeck === d.id}
                isLegal={validation.legal}
                validationError={validation.errors[0]}
                dense={denseDecks}
                isTouch={isTouch}
                disabled={disabled}
                onSelect={() => selectDeck(d.id)}
                onActivate={() => void handleCreate(d, d.commanderName)}
              />
            );
          })}
        </SavedDeckPickerSection>
        <div className="mx-4 border-t" />

        {hubDecks.enabled && (
          <div className="p-4">
            <SectionLabel id={communityId}>{i18n._(msg`Community`)}</SectionLabel>
            <p className="text-ui-meta text-muted-foreground mt-0.5 mb-3">
              {i18n._(msg`Community decks are downloaded when selected.`)}
            </p>
            {hubDecks.error ? (
              <div className="flex flex-wrap items-center gap-2 text-ui-meta text-destructive">
                <span className="min-w-0 break-words">{hubDecks.error}</span>
                <Button variant="outline" size="sm" onClick={hubDecks.retry}>
                  {i18n._(msg`Retry`)}
                </Button>
              </div>
            ) : hubDecks.loading && hubSearchResults.length === 0 ? (
              <p role="status" className="py-2 text-ui-meta text-muted-foreground">
                {i18n._(msg`Loading Community decks…`)}
              </p>
            ) : hubSearchResults.length === 0 ? (
              <p className="text-ui-meta text-muted-foreground italic">
                {i18n._(msg`No Community decks match your search.`)}
              </p>
            ) : (
              <div
                className={cn(
                  "grid gap-3",
                  "grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))]",
                )}
              >
                {hubSearchResults.map((deck) => {
                  const loaded = loadedHubDecks[deck.id];
                  const validation = loaded
                    ? validateHubDeck(loaded.deck)
                    : { legal: true, errors: [] as string[] };
                  return (
                    <DeckSelectionCard
                      key={deck.id}
                      name={loadingHubDeckId === deck.id ? i18n._(msg`Loading ${deck.title}…`) : deck.title}
                      color={deck.colors}
                      author={deck.author}
                      cardCount={deck.cardCount + deck.commanders.length}
                      badge={i18n._(msg`Community`)}
                      cards={[]}
                      cover={undefined}
                      coverImageUrl={deck.coverImageUrl}
                      isPreset={false}
                      isHub
                      isSelected={selectedDeck === `hub:${deck.id}`}
                      isLegal={validation.legal}
                      validationError={validation.errors[0]}
                      dense={denseDecks}
                      isTouch={isTouch}
                      disabled={disabled}
                      loading={loadingHubDeckId === deck.id}
                      onSelect={() => void selectHubDeck(deck)}
                      onActivate={() => void selectHubDeck(deck, true)}
                    />
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className="mx-4 border-t" />
        <div className="p-4">
          <SectionLabel id={presetsId}>{i18n._(msg`Presets`)}</SectionLabel>
          <p className="text-ui-meta text-muted-foreground mt-0.5 mb-3">
            {i18n._(msg`Pre-built themed decks — always legal, great for testing mechanics.`)}
          </p>
          {filteredPresetEntries.length === 0 ? (
            <p className="text-ui-meta text-muted-foreground italic">
              {i18n._(msg`No preset decks match your search.`)}
            </p>
          ) : (
            <div
              className={cn(
                "grid gap-3",
                "grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))]",
              )}
            >
              {filteredPresetEntries.map((deck) => {
                const validation = validateDeck(deck);
                return (
                  <DeckSelectionCard
                    key={deck.id}
                    name={deck.name}
                    desc={deck.desc}
                    color={deck.color}
                    cards={deck.cards}
                    cover={deck.cover}
                    isPreset={deck.isPreset}
                    isSelected={selectedDeck === deck.id}
                    isLegal={validation.legal}
                    validationError={validation.errors[0]}
                    dense={denseDecks}
                    isTouch={isTouch}
                    disabled={disabled}
                    onSelect={() => selectDeck(deck.id)}
                    onActivate={() => void handleCreate(deck, deck.commanderName)}
                  />
                );
              })}
            </div>
          )}
        </div>
      </DeckPickerList>
    </div>
  );
}
function SectionLabel({ id, children }: { id?: string; children: React.ReactNode }) {
  return (
    <h3
      id={id}
      tabIndex={id ? -1 : undefined}
      className="rounded-sm text-ui-label uppercase tracking-wider text-muted-foreground font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {children}
    </h3>
  );
}
