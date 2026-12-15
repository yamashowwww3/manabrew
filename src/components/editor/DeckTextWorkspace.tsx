import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormatDropdown } from "@/components/FormatDropdown";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { DEFAULT_IMPORT_NAME } from "@/lib/constants";
import { GAME_FORMATS } from "@/lib/formats";
import { cn } from "@/lib/utils";
import {
  deckImportEntryZone,
  isDetectedCommander,
  parseDeckListText,
  parseDeckListTextReview,
  suggestedDeckName,
  type ParsedDeckEntry,
} from "@/lib/deckImport";
import type { DeckFormat } from "@/protocol/deck";
import type { CardDto } from "@/protocol/game";
import { DeckTextInput } from "./DeckTextInput";
import type { DeckTextEditorHandle } from "./DeckTextEditor";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";

interface DeckTextWorkspaceProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode?: "create" | "add" | "edit";
  initialText?: string;
  onPreviewCard?: (card: CardDto | null) => void;
  onTextDirtyChange?: (dirty: boolean) => void;
  onImport: (
    entries: ParsedDeckEntry[],
    name: string,
    formatId: DeckFormat | undefined,
    onProgress: (fraction: number) => void,
    source: "text" | "clipboard",
    text?: string,
  ) => Promise<boolean | void>;
}
interface DeckListRow {
  entry: ParsedDeckEntry;
  delta: number;
}
function deckListChanges(before: ParsedDeckEntry[], after: ParsedDeckEntry[]): DeckListRow[] {
  const rows = new Map<string, DeckListRow>();
  const tally = (entry: ParsedDeckEntry, delta: number) => {
    const key = `${deckImportEntryZone(entry)}::${entry.name.toLowerCase()}::${entry.setCode ?? ""}::${entry.collectorNumber?.toLowerCase() ?? ""}::${entry.foil === true}`;
    const row = rows.get(key);
    if (row) row.delta += delta;
    else rows.set(key, { entry, delta });
  };
  for (const entry of before) tally(entry, -entry.count);
  for (const entry of after) tally(entry, entry.count);
  return [...rows.values()].filter((row) => row.delta !== 0);
}
function guideSteps() {
  return [
    i18n._(msg`Open your deck on Moxfield.`),
    i18n._(msg`Click the ••• menu, then Export.`),
    i18n._(msg`Choose "Copy Plain Text" and copy it to your clipboard.`),
  ];
}
function importFormats() {
  return [
    { id: "", name: i18n._(msg`Auto-detect`) },
    ...GAME_FORMATS.filter((format) => format.id !== "oathbreaker" && !format.deckFormat),
  ];
}
export function DeckTextWorkspace({
  open,
  onOpenChange,
  onImport,
  mode = "create",
  initialText = "",
  onPreviewCard,
  onTextDirtyChange,
}: DeckTextWorkspaceProps) {
  const editor = useRef<DeckTextEditorHandle>(null);
  const restoreEditorFocus = useRef(false);
  const normalizedInitialText = useMemo(() => initialText.replace(/\r\n?/g, "\n"), [initialText]);
  const [text, setText] = useState(normalizedInitialText);
  const [source, setSource] = useState<"text" | "clipboard">("text");
  const [customName, setCustomName] = useState<string | null>(null);
  const [formatId, setFormatId] = useState<DeckFormat | "">("");
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [reviewing, setReviewing] = useState(false);
  const close = useCallback(() => {
    setText("");
    setSource("text");
    setCustomName(null);
    setFormatId("");
    setImporting(false);
    setProgress(0);
    setReviewing(false);
    onOpenChange(false);
  }, [onOpenChange]);
  const parsed = useMemo(() => parseDeckListTextReview(text, open), [open, text]);
  const { entries, unrecognizedLines } = parsed;
  const name = customName ?? suggestedDeckName(entries);
  const mainCount = entries.reduce(
    (s, e) => (e.side || e.maybe || isDetectedCommander(e) ? s : s + e.count),
    0,
  );
  const sideCount = entries.reduce(
    (s, e) => (e.side && !isDetectedCommander(e) ? s + e.count : s),
    0,
  );
  const maybeCount = entries.reduce(
    (s, e) => (e.maybe && !isDetectedCommander(e) ? s + e.count : s),
    0,
  );
  const commanderCount = entries.reduce((s, e) => (isDetectedCommander(e) ? s + e.count : s), 0);
  const dirty = text.trim().length > 0;
  const valid =
    mode === "edit"
      ? unrecognizedLines.length === 0 && (entries.length > 0 || parsed.hasSections || !dirty)
      : entries.length > 0;
  const initialEntries = useMemo(() => parseDeckListText(initialText), [initialText]);
  const reviewRows = useMemo(
    () =>
      mode === "edit"
        ? deckListChanges(initialEntries, entries)
        : entries.map((entry) => ({ entry, delta: entry.count })),
    [mode, initialEntries, entries],
  );
  const addedCount = reviewRows.reduce((s, row) => (row.delta > 0 ? s + row.delta : s), 0);
  const removedCount = reviewRows.reduce((s, row) => (row.delta < 0 ? s - row.delta : s), 0);
  const recordClipboard = useCallback(() => setSource("clipboard"), []);
  const updateText = useCallback((next: string) => setText(next.replace(/\r\n?/g, "\n")), []);
  const textChanged = text !== normalizedInitialText;
  useLayoutEffect(() => {
    if (open && mode === "edit") onTextDirtyChange?.(textChanged);
  }, [open, mode, textChanged, onTextDirtyChange]);
  useLayoutEffect(() => {
    if (!open || reviewing || !restoreEditorFocus.current) return;
    restoreEditorFocus.current = false;
    editor.current?.focus();
  }, [open, reviewing]);

  const pasteFromClipboard = useCallback(async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip.trim()) {
        setText(clip.replace(/\r\n?/g, "\n"));
        recordClipboard();
        editor.current?.focus();
      }
    } catch {
      toast.error(i18n._(msg`Couldn't read the clipboard. Paste manually instead.`));
    }
  }, [recordClipboard]);
  const handleImportClick = useCallback(async () => {
    if (!valid || importing || (mode === "edit" && reviewRows.length === 0)) return;
    setImporting(true);
    setProgress(0);
    try {
      const applied = await onImport(
        entries,
        name,
        formatId || undefined,
        setProgress,
        source,
        text,
      );
      if (applied !== false) close();
      else setImporting(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : i18n._(msg`Import failed`));
      setImporting(false);
    }
  }, [
    valid,
    importing,
    mode,
    reviewRows.length,
    entries,
    name,
    formatId,
    onImport,
    close,
    source,
    text,
  ]);
  const copy = {
    create: {
      title: i18n._(msg`Import a deck`),
      busy: i18n._(msg`Building "${name.trim() || DEFAULT_IMPORT_NAME}"…`),
      hint: null,
      review: i18n._(msg`Review import`),
      confirm: i18n._(msg`Confirm import`),
    },
    add: {
      title: i18n._(msg`Add cards from a list`),
      busy: i18n._(msg`Adding cards to this deck…`),
      hint: i18n._(msg`Paste a deck list to merge its cards into this deck.`),
      review: i18n._(msg`Review addition`),
      confirm: i18n._(msg`Confirm addition`),
    },
    edit: {
      title: i18n._(msg`Edit deck as text`),
      busy: i18n._(msg`Updating this deck…`),
      hint: null,
      review: i18n._(msg`Review changes`),
      confirm: i18n._(msg`Apply changes`),
    },
  }[mode];
  const description = importing ? copy.busy : copy.hint;
  const content = (
    <>
      {importing ? (
        <div className={cn("space-y-3 py-10", mode === "edit" && "min-h-0 flex-1 overflow-auto")}>
          <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
          <div className="text-center text-ui-meta font-medium tabular-nums">
            {Math.round(progress * 100)}%
          </div>
        </div>
      ) : reviewing ? (
        <>
          <div className={cn("space-y-3", mode === "edit" && "min-h-0 flex-1 overflow-auto")}>
            <div className="flex items-center justify-between">
              <Button
                variant="ghost"
                size="sm"
                className="touch:min-w-11 touch:min-h-11 gap-1"
                autoFocus
                onClick={() => {
                  restoreEditorFocus.current = true;
                  setReviewing(false);
                }}
              >
                <ArrowLeft className="h-3.5 w-3.5" /> {i18n._(msg`Edit list`)}
              </Button>
              <span className="text-ui-meta text-muted-foreground">
                {mode === "edit"
                  ? i18n._(msg`${addedCount} added · ${removedCount} removed`)
                  : i18n._(
                      msg`${mainCount + sideCount + maybeCount + commanderCount} cards · ${entries.length} entries`,
                    )}
              </span>
            </div>
            {mode === "edit" && entries.length === 0 && removedCount > 0 && (
              <p className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-ui-body text-warning">
                {i18n._(
                  msg`This clears the command zone, main deck, sideboard, and maybeboard. Other supplementary zones stay unchanged.`,
                )}
              </p>
            )}
            {reviewRows.length === 0 ? (
              <p className="rounded-lg border px-3 py-6 text-center text-ui-body text-muted-foreground">
                {i18n._(msg`The list matches the current deck.`)}
              </p>
            ) : (
              <div className="max-h-[45dvh] overflow-auto rounded-lg border">
                <table className="w-full text-ui-label">
                  <thead className="sticky top-0 bg-background text-left text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-medium">
                        {mode === "edit" ? i18n._(msg`Change`) : i18n._(msg`Qty`)}
                      </th>
                      <th className="px-3 py-2 font-medium">{i18n._(msg`Card`)}</th>
                      <th className="px-3 py-2 font-medium">{i18n._(msg`Destination`)}</th>
                      <th className="px-3 py-2 font-medium">{i18n._(msg`Printing`)}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {reviewRows.map(({ entry, delta }, index) => (
                      <tr
                        key={`${entry.name}-${entry.setCode ?? ""}-${entry.collectorNumber ?? ""}-${index}`}
                      >
                        <td
                          className={cn(
                            "px-3 py-2 font-mono",
                            mode === "edit" &&
                              (delta > 0 ? "text-legality-legal" : "text-destructive"),
                          )}
                        >
                          {mode === "edit" ? (delta > 0 ? `+${delta}` : `\u2212${-delta}`) : delta}
                        </td>
                        <td className="px-3 py-2 font-medium">{entry.name}</td>
                        <td className="px-3 py-2 text-muted-foreground">
                          {isDetectedCommander(entry)
                            ? i18n._(msg`Command zone`)
                            : entry.side
                              ? i18n._(msg`Sideboard`)
                              : entry.maybe
                                ? i18n._(msg`Maybeboard`)
                                : i18n._(msg`Main deck`)}
                        </td>
                        <td className="px-3 py-2 text-muted-foreground">
                          {entry.setCode
                            ? `${entry.setCode.toUpperCase()}${entry.collectorNumber ? ` #${entry.collectorNumber}` : ""}${entry.foil ? ` · ${i18n._(msg`foil`)}` : ""}`
                            : entry.foil
                              ? i18n._(msg`Foil · default printing`)
                              : i18n._(msg`Default printing`)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {unrecognizedLines.length > 0 && (
              <div className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-ui-meta text-warning">
                {unrecognizedLines.length === 1
                  ? i18n._(msg`One line was not recognized and will be skipped.`)
                  : i18n._(
                      msg`${unrecognizedLines.length} lines were not recognized and will be skipped.`,
                    )}
              </div>
            )}
            <p className="text-ui-body text-muted-foreground">
              {mode === "edit"
                ? i18n._(
                    msg`Cards and requested printings must all resolve before changes are applied. Unchanged copies keep their printing, finish, and custom appearance.`,
                  )
                : i18n._(
                    msg`Exact set, collector number, and foil finish are preserved when supplied. Unavailable printings are reported after verification.`,
                  )}
            </p>
          </div>
          <div className="flex shrink-0 items-center justify-end gap-2 border-t pt-2">
            <Button variant="ghost" size="sm" onClick={close}>
              {i18n._(msg`Cancel`)}
            </Button>
            <Button
              variant="primary"
              size="sm"
              className="touch:min-w-11 touch:min-h-11 gap-1"
              onClick={() => void handleImportClick()}
              disabled={!valid || reviewRows.length === 0}
            >
              <Download className="h-3.5 w-3.5" />
              {copy.confirm}
            </Button>
          </div>
        </>
      ) : null}
      {open && (
        <div
          hidden={importing || reviewing}
          className={cn(
            mode === "edit" ? "flex min-h-0 flex-1 flex-col gap-2 overflow-hidden" : "space-y-4",
            (importing || reviewing) && "hidden",
          )}
        >
          <div
            className={cn(
              mode === "edit" ? "flex min-h-0 flex-1 flex-col gap-2 overflow-hidden" : "space-y-4",
            )}
          >
            {mode === "create" && (
              <details className="text-ui-meta text-muted-foreground">
                <summary className="cursor-pointer">{i18n._(msg`How to export from Moxfield`)}</summary>
                <ol className="mt-2 list-decimal space-y-1 pl-5">
                  {guideSteps().map((label) => (
                    <li key={label}>{label}</li>
                  ))}
                </ol>
              </details>
            )}

            {mode === "create" && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_12rem]">
                <div className="space-y-1.5">
                  <label className="touch:min-h-11 text-ui-label font-medium">{i18n._(msg`Deck name`)}</label>
                  <Input
                    value={name}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder={DEFAULT_IMPORT_NAME}
                  />
                </div>
                <div className="space-y-1.5">
                  <span className="block text-ui-label font-medium">{i18n._(msg`Format`)}</span>
                  <FormatDropdown
                    value={formatId}
                    formats={importFormats()}
                    onValueChange={(value) => setFormatId(value as DeckFormat | "")}
                    triggerClassName="min-h-9 w-full justify-start [&>svg:last-child]:ml-auto"
                    triggerLabel={i18n._(msg`Format`)}
                  />
                </div>
              </div>
            )}

            <DeckTextInput
              ref={editor}
              text={text}
              syntax={parsed.syntax}
              cardNames={parsed.cardNames}
              issues={unrecognizedLines}
              editing={mode === "edit"}
              workspace={mode === "edit"}
              onPreviewCard={onPreviewCard}
              previewActive={!reviewing && !importing}
              onChange={updateText}
              onNativePaste={recordClipboard}
              onPaste={pasteFromClipboard}
            />

            {valid ? (
              <p className="text-ui-meta text-muted-foreground">
                {mode === "edit" && entries.length === 0 ? (
                  i18n._(msg`Empty list`)
                ) : (
                  <>
                    {commanderCount > 0 ? i18n._(msg`${commanderCount} command zone · `) : ""}
                    {i18n._(msg`${mainCount} main`)}
                    {mode === "edit" || sideCount > 0
                      ? i18n._(msg` · ${sideCount} sideboard`)
                      : ""}
                    {mode === "edit" || maybeCount > 0
                      ? i18n._(msg` · ${maybeCount} maybeboard`)
                      : ""}
                  </>
                )}
              </p>
            ) : dirty && unrecognizedLines.length === 0 ? (
              <p className="text-ui-meta text-muted-foreground">{i18n._(msg`No recognizable card entries yet`)}</p>
            ) : null}
            {mode === "add" && commanderCount > 0 && (
              <p className="text-ui-body text-muted-foreground">
                {i18n._(
                  msg`Commander entries fill an empty command zone. If it already has a commander, they are added to the main deck instead.`,
                )}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center justify-end gap-2 pt-2 border-t">
            <Button variant="ghost" size="sm" onClick={close}>
              {i18n._(msg`Cancel`)}
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                editor.current?.rememberScroll();
                setReviewing(true);
              }}
              disabled={!valid}
              className="touch:min-w-11 touch:min-h-11 gap-1"
            >
              <Download className="h-3.5 w-3.5" />
              {copy.review}
              {valid && mode !== "edit"
                ? i18n._(msg` ${mainCount + sideCount + maybeCount + commanderCount} cards`)
                : ""}
            </Button>
          </div>
        </div>
      )}
    </>
  );
  if (mode === "edit") {
    return open ? (
      <section
        data-deck-text-workspace
        aria-label={copy.title}
        className="relative flex min-h-0 flex-1 flex-col gap-3 overflow-hidden border-t p-3"
      >
        {importing && (
          <p role="status" className="text-ui-meta text-muted-foreground">
            {copy.busy}
          </p>
        )}
        {content}
      </section>
    ) : null;
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          if (importing) return;
          close();
          return;
        }
        onOpenChange(next);
      }}
    >
      <DialogContent
        className="grid-cols-[minmax(0,1fr)] max-w-2xl"
        {...(!description && { "aria-describedby": undefined })}
        onEscapeKeyDown={(event) => {
          if (event.isComposing || event.repeat || editor.current?.dismissCompletion()) {
            event.preventDefault();
          }
        }}
        onOpenAutoFocus={(event) => {
          if (!editor.current) return;
          event.preventDefault();
          editor.current.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{copy.title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {content}
      </DialogContent>
    </Dialog>
  );
}
