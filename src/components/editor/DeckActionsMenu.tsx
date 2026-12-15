import {
  Bookmark,
  BookOpen,
  ClipboardCopy,
  Command,
  EllipsisVertical,
  FileBox,
  FilePenLine,
  History,
  ImagePlus,
  Images,
  ListPlus,
  Palette,
  Sparkles,
  Share2,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";

interface DeckActionsMenuProps {
  hasCards: boolean;
  canPublish: boolean;
  onEditText: () => void;
  onImport: () => void;
  onExport: () => void;
  onExactExport: () => void;
  onDraft: () => void;
  onCheckpoints: () => void;
  onLabels: () => void;
  onTags: () => void;
  onPlaymat: () => void;
  onPrintings: () => void;
  onOptimizePrintings: () => void;
  onPublish?: () => void;
  onCommands: () => void;
  onGuide: () => void;
  onDelete: () => void;
}

export function DeckActionsMenu({
  hasCards,
  canPublish,
  onEditText,
  onImport,
  onExport,
  onExactExport,
  onDraft,
  onCheckpoints,
  onLabels,
  onTags,
  onPlaymat,
  onPrintings,
  onOptimizePrintings,
  onPublish,
  onCommands,
  onGuide,
  onDelete,
}: DeckActionsMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={i18n._(msg`Deck actions`)} title={i18n._(msg`Deck actions`)}>
          <EllipsisVertical className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuItem onSelect={onEditText}>
          <FilePenLine /> {i18n._(msg`Edit as text`)}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onImport}>
          <ListPlus /> {i18n._(msg`Import list`)}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onExport} disabled={!hasCards}>
          <ClipboardCopy /> {i18n._(msg`Copy deck list`)}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onExactExport} disabled={!hasCards}>
          <Images /> {i18n._(msg`Copy exact printings`)}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onLabels}>
          <Palette /> {i18n._(msg`Deck labels`)}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onTags}>
          <Bookmark /> {i18n._(msg`Manage card tags`)}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onPlaymat}>
          <ImagePlus /> {i18n._(msg`Edit playmat`)}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onPrintings}>
          <Images /> {i18n._(msg`Change deck printings`)}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onOptimizePrintings}>
          <Sparkles /> {i18n._(msg`Optimize deck printings`)}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onDraft}>
          <FileBox /> {i18n._(msg`Save as draft`)}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onCheckpoints}>
          <History /> {i18n._(msg`Local checkpoints`)}
        </DropdownMenuItem>
        {onPublish && (
          <DropdownMenuItem onSelect={onPublish} disabled={!canPublish}>
            <Share2 /> {i18n._(msg`Publish to Community`)}
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onCommands}>
          <Command /> {i18n._(msg`Command palette`)}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onGuide}>
          <BookOpen /> {i18n._(msg`Deck editor guide`)}
        </DropdownMenuItem>
        <DropdownMenuItem className="text-destructive" onSelect={onDelete}>
          <Trash2 /> {i18n._(msg`Delete deck`)}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
