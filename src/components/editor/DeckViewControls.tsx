import { Layers, LayoutGrid, List } from "lucide-react";
import { AppSelect, AppSelectOption } from "@/components/ui/AppSelect";
import { Button } from "@/components/ui/button";
import { GROUP_BY_OPTIONS, SORT_OPTIONS } from "./deckBuilder.utils";
import type { GroupByMode, SortMode, ViewMode } from "./deckBuilder.utils";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";

function groupLabel(value: GroupByMode): string {
  switch (value) {
    case "type":
      return i18n._(msg`Type`);
    case "cmc":
      return i18n._(msg`Mana Value`);
    case "color":
      return i18n._(msg`Color`);
    case "custom":
      return i18n._(msg`Custom Tags`);
  }
}
function sortLabel(value: SortMode): string {
  switch (value) {
    case "name":
      return i18n._(msg`Name`);
    case "mana-value":
      return i18n._(msg`Mana Value`);
    case "quantity":
      return i18n._(msg`Quantity`);
    case "owned":
      return i18n._(msg`Owned First`);
    case "not-owned":
      return i18n._(msg`Not Owned First`);
  }
}
export function DeckViewControls({
  groupBy,
  sortBy,
  viewMode,
  onGroupByChange,
  onSortByChange,
  onViewModeChange,
}: {
  groupBy: GroupByMode;
  sortBy: SortMode;
  viewMode: ViewMode;
  onGroupByChange: (groupBy: GroupByMode) => void;
  onSortByChange: (sortBy: SortMode) => void;
  onViewModeChange: (viewMode: ViewMode) => void;
}) {
  return (
    <>
      <div className="flex shrink-0 rounded-md border" role="group" aria-label={i18n._(msg`Deck view`)}>
        {(
          [
            ["list", i18n._(msg`List`), i18n._(msg`List view`), List],
            ["visual", i18n._(msg`Grid`), i18n._(msg`Grid view`), LayoutGrid],
            ["stack", i18n._(msg`Stacks`), i18n._(msg`Stacks view`), Layers],
          ] as const
        ).map(([mode, , viewLabel, Icon]) => (
          <Button
            key={mode}
            variant={viewMode === mode ? "selected" : "ghost"}
            size="icon-sm"
            className="h-8 w-8 shadow-none"
            aria-label={viewLabel}
            aria-pressed={viewMode === mode}
            title={viewLabel}
            onClick={() => onViewModeChange(mode)}
          >
            <Icon className="size-4" />
          </Button>
        ))}
      </div>
      <label className="relative flex min-w-0 flex-col pt-2">
        <span className="pointer-events-none absolute left-2 top-2 -translate-y-1/2 bg-card px-1 text-ui-meta leading-none text-muted-foreground">
          {i18n._(msg`Group`)}
        </span>
        <AppSelect
          value={groupBy}
          onValueChange={(group) => onGroupByChange(group as GroupByMode)}
          aria-label={i18n._(msg`Group by: ${groupLabel(groupBy)}`)}
          className="min-h-8 bg-card px-2.5 pt-1.5"
        >
          {GROUP_BY_OPTIONS.map(({ value }) => (
            <AppSelectOption key={value} value={value}>
              {groupLabel(value)}
            </AppSelectOption>
          ))}
        </AppSelect>
      </label>
      <label className="relative flex min-w-0 flex-col pt-2">
        <span className="pointer-events-none absolute left-2 top-2 -translate-y-1/2 bg-card px-1 text-ui-meta leading-none text-muted-foreground">
          {i18n._(msg`Sort`)}
        </span>
        <AppSelect
          value={sortBy}
          onValueChange={(sort) => onSortByChange(sort as SortMode)}
          aria-label={i18n._(msg`Sort by: ${sortLabel(sortBy)}`)}
          className="min-h-8 bg-card px-2.5 pt-1.5"
        >
          {SORT_OPTIONS.map(({ value }) => (
            <AppSelectOption key={value} value={value}>
              {sortLabel(value)}
            </AppSelectOption>
          ))}
        </AppSelect>
      </label>
    </>
  );
}
