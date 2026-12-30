import { useEffect, useId, useRef, type ReactNode, type RefObject } from "react";
import { Modal } from "./Modal";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  CARD_SIZE_MULTIPLIER_MAX,
  CARD_SIZE_MULTIPLIER_MIN,
  usePreferencesStore,
} from "@/stores/usePreferencesStore";
import {
  HOVER_DELAY_MAX,
  HOVER_DELAY_MIN,
  HOVER_DELAY_STEP,
} from "@/components/game/game.constants";
import { BATTLEFIELD_CARD_STYLE_OPTIONS } from "@/components/game/battlefieldCardStyles";
import {
  INLINE_CARD_STYLE_OPTIONS,
  IN_GAME_CARD_PREVIEW_STYLE_OPTIONS,
} from "@/components/game/cardPreviewStyles";
import { usePromptPreferencesStore } from "@/stores/usePromptPreferencesStore";
import { HAND_ORDER_OPTIONS } from "@/lib/handOrder";
import { TableSetupTableCard } from "@/components/lobby/TableSetupTableCard";
import { useIsMobileGame } from "@/hooks/useBreakpoints";
import { useIsHeadsUpMatch } from "@/hooks/useTrialBoard";
import { useServerStore } from "@/stores/useServerStore";
import { PhaseLayoutChoice } from "./PhaseLayoutChoice";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";

export type GameSettingsFocusTarget = "confirmPassWithMana";

function Choice<T extends string | boolean>({
  label,
  hint,
  value,
  options,
  onChange,
  fieldsetRef,
  highlighted = false,
  autofocusValue,
}: {
  label: string;
  hint?: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  fieldsetRef?: RefObject<HTMLFieldSetElement | null>;
  highlighted?: boolean;
  autofocusValue?: T;
}) {
  return (
    <div
      className={cn(
        highlighted && "rounded-lg border border-selection-border bg-selection/20 p-3 -mx-3",
      )}
    >
      <fieldset ref={fieldsetRef} className="space-y-2">
        <legend className="text-ui-label font-medium">{label}</legend>
        <div className="flex flex-wrap gap-2">
          {options.map((option) => (
            <Button
              key={String(option.value)}
              size="sm"
              variant={value === option.value ? "selected" : "outline"}
              aria-pressed={value === option.value}
              data-autofocus={autofocusValue === option.value ? "" : undefined}
              onClick={() => onChange(option.value)}
            >
              {option.label}
            </Button>
          ))}
        </div>
        {hint && <p className="text-ui-meta text-muted-foreground">{hint}</p>}
      </fieldset>
    </div>
  );
}
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-5 rounded-xl border bg-muted/10 p-4">
      <h3 className="text-ui-meta font-bold uppercase tracking-wide text-muted-foreground">
        {title}
      </h3>
      {children}
    </section>
  );
}
const onOff = () => [
  { value: true, label: i18n._(msg`On`) },
  { value: false, label: i18n._(msg`Off`) },
];

export function GameSettingsModal({
  onClose,
  focusSetting,
}: {
  onClose: () => void;
  focusSetting?: GameSettingsFocusTarget;
}) {
  const prefs = usePreferencesStore();
  const headsUpMatch = useIsHeadsUpMatch();
  const mobile = useIsMobileGame();
  const fullControl = usePromptPreferencesStore((s) => s.fullControl);
  const setFullControl = usePromptPreferencesStore((s) => s.setFullControl);
  const confirmPassWithMana = usePromptPreferencesStore((s) => s.confirmPassWithMana);
  const setConfirmPassWithMana = usePromptPreferencesStore((s) => s.setConfirmPassWithMana);
  const id = useId();
  const confirmPassRef = useRef<HTMLFieldSetElement>(null);
  const roomTableStyle = useServerStore((s) => s.currentRoom?.table_style);
  const tableBackgroundLocked = roomTableStyle != null;
  useEffect(() => {
    if (focusSetting !== "confirmPassWithMana") return;
    confirmPassRef.current?.scrollIntoView({ block: "center" });
  }, [focusSetting]);
  return (
    <Modal onClose={onClose} maxWidth="max-w-xl">
      <Modal.CloseShortcut keybinding="open-settings" onClose={onClose} />
      <Modal.Header onClose={onClose}>
        <h2 className="text-base font-semibold">{i18n._(msg`Board settings`)}</h2>
        <p className="text-ui-meta text-muted-foreground">
          {i18n._(
            msg`Changes apply immediately. Card view and front/back face are separate controls.`,
          )}
        </p>
      </Modal.Header>
      <Modal.Body className="space-y-4">
        <Section title={i18n._(msg`Cards and previews`)}>
          <Choice
            label={i18n._(msg`Sort hand`)}
            value={prefs.handOrderMode}
            options={HAND_ORDER_OPTIONS}
            onChange={prefs.setHandOrderMode}
            hint={i18n._(msg`Manual preserves your placement; automatic modes arrange new cards.`)}
          />
          <Choice
            label={i18n._(msg`Hand default view`)}
            value={prefs.handCardStyle}
            options={INLINE_CARD_STYLE_OPTIONS}
            onChange={prefs.setHandCardStyle}
          />
          <Choice
            label={i18n._(msg`Stack default view`)}
            value={prefs.stackCardStyle}
            options={INLINE_CARD_STYLE_OPTIONS}
            onChange={prefs.setStackCardStyle}
          />
          <Choice
            label={i18n._(msg`Prompt and dialog default view`)}
            value={prefs.promptCardStyle}
            options={INLINE_CARD_STYLE_OPTIONS}
            onChange={prefs.setPromptCardStyle}
            hint={i18n._(
              msg`Generated cards use Card Glint frames with current game information. Original shows the printed scan. Individual cards can still be switched.`,
            )}
          />
          <Choice
            label={i18n._(msg`Board hover preview view`)}
            value={prefs.inGameCardPreviewStyle}
            options={IN_GAME_CARD_PREVIEW_STYLE_OPTIONS}
            onChange={prefs.setInGameCardPreviewStyle}
          />
        </Section>
        <Section title={i18n._(msg`Priority and prompts`)}>
          <Choice
            label={i18n._(msg`Priority windows`)}
            value={fullControl}
            options={[
              { value: false, label: i18n._(msg`Autopass`) },
              { value: true, label: i18n._(msg`Full control`) },
            ]}
            onChange={setFullControl}
            hint={i18n._(
              msg`Full control stops at every window. Autopass skips windows with only mana abilities after a short delay.`,
            )}
          />
          <Choice
            label={i18n._(msg`Confirm passing with unspent mana`)}
            value={confirmPassWithMana}
            options={onOff()}
            onChange={setConfirmPassWithMana}
            fieldsetRef={confirmPassRef}
            highlighted={focusSetting === "confirmPassWithMana"}
            autofocusValue={focusSetting === "confirmPassWithMana" ? false : undefined}
            hint={i18n._(
              msg`Ask before passing with an empty stack while mana is in your pool. Pauses autopass while mana is floating.`,
            )}
          />
          <Choice
            label={i18n._(msg`Choose simultaneous trigger order`)}
            value={prefs.chooseOrderOnMultipleTriggers}
            options={onOff()}
            onChange={prefs.setChooseOrderOnMultipleTriggers}
            hint={i18n._(msg`When off, simultaneous triggers are ordered automatically.`)}
          />
          <Choice
            label={i18n._(msg`Touch feedback`)}
            value={prefs.hapticFeedback}
            options={onOff()}
            onChange={prefs.setHapticFeedback}
            hint={i18n._(
              msg`Short vibrations on long-press recognition, placements, and rejected drops. Only takes effect on devices that support it.`,
            )}
          />
        </Section>
        <Section title={i18n._(msg`Board appearance`)}>
          {headsUpMatch && !mobile && (
            <Choice
              label={i18n._(msg`Use the new board (trial version)`)}
              value={prefs.trialBoardInMatches}
              options={onOff()}
              onChange={prefs.setTrialBoardInMatches}
              hint={i18n._(msg`Only your side changes. Your opponent can use either board.`)}
            />
          )}
          <PhaseLayoutChoice />
          <Choice
            label={i18n._(msg`Turn banner`)}
            value={prefs.turnBanner}
            options={onOff()}
            onChange={prefs.setTurnBanner}
          />
          <div className="space-y-2">
            <label htmlFor={`${id}-size`} className="text-ui-label font-medium">
              {i18n._(msg`Card size ·`)} {Math.round(prefs.cardSizeMultiplier * 100)}%
            </label>
            <input
              id={`${id}-size`}
              type="range"
              min={CARD_SIZE_MULTIPLIER_MIN * 100}
              max={CARD_SIZE_MULTIPLIER_MAX * 100}
              step={5}
              value={prefs.cardSizeMultiplier * 100}
              onChange={(e) => prefs.setCardSizeMultiplier(Number(e.target.value) / 100)}
              className="w-full min-h-8 touch:min-h-11 accent-primary"
            />
          </div>
          <Choice
            label={i18n._(msg`Battlefield card style`)}
            value={prefs.battlefieldCardStyle}
            options={BATTLEFIELD_CARD_STYLE_OPTIONS}
            onChange={prefs.setBattlefieldCardStyle}
            hint={i18n._(
              msg`Applies to battlefield cards. Hand, stack and dialog view settings are independent.`,
            )}
          />
          <Choice
            label={i18n._(msg`Battlefield arrangement`)}
            value={prefs.battlefieldAutoSort}
            options={[
              { value: false, label: i18n._(msg`Free placement`) },
              { value: true, label: i18n._(msg`Auto-arrange`) },
            ]}
            onChange={prefs.setBattlefieldAutoSort}
          />
          <Choice
            label={i18n._(msg`Opponent layout`)}
            value={prefs.opponentLayout}
            options={[
              { value: "focused", label: i18n._(msg`Focused`) },
              { value: "overview", label: i18n._(msg`Overview`) },
            ]}
            onChange={prefs.setOpponentLayout}
          />
          <Choice
            label={i18n._(msg`Show opponent hand fan`)}
            value={prefs.opponentHandFan}
            options={[
              { value: "always", label: i18n._(msg`Always`) },
              { value: "revealed", label: i18n._(msg`Only when revealed`) },
              { value: "never", label: i18n._(msg`Never`) },
            ]}
            onChange={prefs.setOpponentHandFan}
          />
          <Choice
            label={i18n._(msg`Preferred hand`)}
            value={prefs.mobileHandedness}
            options={[
              { value: "right", label: i18n._(msg`Right`) },
              { value: "left", label: i18n._(msg`Left`) },
            ]}
            onChange={prefs.setMobileHandedness}
            hint={i18n._(
              msg`Pins compact touch controls to the chosen bottom corner. Desktop layout is unaffected.`,
            )}
          />
          <div className="space-y-2">
            <p className="text-ui-label font-medium">{i18n._(msg`Table background`)}</p>
            <TableSetupTableCard
              background={prefs.boardBackgroundId}
              onBackgroundChange={prefs.setBoardBackgroundId}
              columns={4}
              className=""
              disabled={tableBackgroundLocked}
            />
            <p className="text-ui-meta text-muted-foreground">
              {tableBackgroundLocked
                ? i18n._(msg`The host picked this table's background when creating it.`)
                : i18n._(
                    msg`Used when a table does not provide its own background, including offline games.`,
                  )}
            </p>
          </div>
          <Choice
            label={i18n._(msg`Zone piles`)}
            value={prefs.lockZoneTiles}
            options={[
              { value: false, label: i18n._(msg`Movable`) },
              { value: true, label: i18n._(msg`Locked`) },
            ]}
            onChange={prefs.setLockZoneTiles}
            hint={i18n._(
              msg`Locking prevents dragging piles; viewing their cards remains available.`,
            )}
          />
          <Choice
            label={i18n._(msg`Decorative animations`)}
            value={prefs.inGameAnimations}
            options={onOff()}
            onChange={prefs.setInGameAnimations}
          />
        </Section>
        <Section title={i18n._(msg`Inspection input`)}>
          <Choice
            label={i18n._(msg`Board preview trigger`)}
            value={prefs.cardPreviewMode}
            options={[
              { value: "hover", label: i18n._(msg`Hover`) },
              { value: "right-click", label: i18n._(msg`Right click`) },
            ]}
            onChange={prefs.setCardPreviewMode}
            hint={i18n._(
              msg`Zone explorers support persistent tap and keyboard inspection independently.`,
            )}
          />
          <div className="space-y-2">
            <label htmlFor={`${id}-delay`} className="text-ui-label font-medium">
              {i18n._(msg`Hover delay ·`)} {prefs.cardHoverDelayMs}ms
            </label>
            <input
              id={`${id}-delay`}
              type="range"
              min={HOVER_DELAY_MIN}
              max={HOVER_DELAY_MAX}
              step={HOVER_DELAY_STEP}
              value={prefs.cardHoverDelayMs}
              onChange={(e) => prefs.setCardHoverDelayMs(Number(e.target.value))}
              className="w-full min-h-8 touch:min-h-11 accent-primary"
            />
          </div>
        </Section>
      </Modal.Body>
      <Modal.Footer>
        <Modal.Close onClose={onClose} variant="ghost">
          {i18n._(msg`Done`)}
        </Modal.Close>
      </Modal.Footer>
    </Modal>
  );
}
