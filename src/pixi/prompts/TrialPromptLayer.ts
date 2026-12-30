import { Container, type Application } from "pixi.js";
import { i18n } from "@/i18n/i18n";
import { msg } from "@lingui/core/macro";
import { formatCombo } from "@/lib/keybindings";
import { trialPhaseLabel } from "@/lib/trialPhases";
import type { PromptActionViewKey } from "@/stores/useGameDevStore";
import { resolveCombo, useKeybindingsStore } from "@/stores/useKeybindingsStore";
import { passPriorityLabel } from "@/stores/usePhaseStopStore";
import { usePromptPreferencesStore } from "@/stores/usePromptPreferencesStore";
import { DesktopPromptLayerPresentation } from "./DesktopPromptLayerPresentation";
import { PromptLayer } from "./PromptLayer";
import { promptText, type ActionViewLayout } from "./PromptLayerBase";
import type { PromptButton } from "./PromptButton";
import type { PromptLayerCallbacks, PromptOverlaySpec } from "./prompt.types";

const BUTTON_HEIGHT = 42;
const BUTTON_GAP = 8;
const BUTTON_RADIUS = 8;

interface RowColors {
  color: string;
  foreground: string;
  disabled: boolean;
}

const PASS_DELAY_MS = 450;
/** Long enough to read what the opponent just did. */
const OPPONENT_STACK_DELAY_MS = 1400;

class TrialPromptLayerPresentation extends DesktopPromptLayerPresentation {
  readonly phaseTab = false;
  readonly answersOnPick = true;
}

/** Your own spell or ability resolves by itself unless full control is on. */
function resolvesOwnStack(spec: PromptOverlaySpec | null): boolean {
  return (
    spec?.currentPrompt?.input.type === "chooseAction" &&
    !spec.action.isWaitingForResponse &&
    !usePromptPreferencesStore.getState().fullControl &&
    spec.gameView.stack.at(-1)?.controllerId === spec.localPlayerId
  );
}

export class TrialPromptLayer extends PromptLayer {
  constructor(app: Application, callbacks: PromptLayerCallbacks = {}) {
    super(app, new TrialPromptLayerPresentation(), callbacks);
  }

  protected override autopasses(spec: PromptOverlaySpec | null): boolean {
    return super.autopasses(spec) || resolvesOwnStack(spec);
  }

  protected override autopassDelayMs(spec: PromptOverlaySpec | null): number {
    const top = spec?.gameView.stack.at(-1);
    return top && top.controllerId !== spec!.localPlayerId
      ? OPPONENT_STACK_DELAY_MS
      : PASS_DELAY_MS;
  }

  protected override showsHeaderUndo(promptType: string | undefined): boolean {
    return !["chooseAction", "chooseAttackers", "chooseBlockers"].includes(promptType ?? "");
  }

  protected override buildActionView(
    viewKey: PromptActionViewKey,
    width: number,
    minimal: boolean,
    touch: boolean,
    preview: boolean,
  ): ActionViewLayout {
    const { action } = this.spec!;
    const disabled = action.isWaitingForResponse || action.isWaitingForOthers || preview;
    if (viewKey === "chooseAttackers") return this.buildAttackView(width, disabled);
    if (viewKey === "chooseBlockers") return this.buildBlockView(width, disabled);
    return super.buildActionView(viewKey, width, minimal, touch, preview);
  }

  private buildAttackView(width: number, disabled: boolean): ActionViewLayout {
    const { action } = this.spec!;
    const attackCount = action.attackAssignmentCount + action.pendingAttackers.length;
    const attackAll = action.multipleAttackDefenders
      ? () => action.onBeginAttackTargetPick(action.availableAttackerIds)
      : () =>
          action.onDeclareAttackers(
            action.availableAttackerIds,
            action.selectedAttackDefenderId ?? undefined,
          );
    const note =
      action.attackError ??
      action.mustAttackHint ??
      (action.pendingAttackers.length > 0 && action.multipleAttackDefenders
        ? i18n._(msg`Pick a target — click an opponent or planeswalker`)
        : null);
    return this.stackRows(width, note, [
      ...this.undoRow(width, disabled),
      attackCount > 0
        ? this.stackedButton(
            i18n._(msg`Attack (${attackCount})`),
            "pass-priority",
            width,
            action.onSubmitAttack,
            this.primaryRow(disabled),
          )
        : this.stackedButton(
            i18n._(msg`Do not attack`),
            null,
            width,
            action.onPassPriority,
            this.primaryRow(disabled),
          ),
      this.stackedButton(
        i18n._(msg`Attack All`),
        null,
        width,
        attackAll,
        this.secondaryRow(disabled),
      ),
    ]);
  }

  private buildBlockView(width: number, disabled: boolean): ActionViewLayout {
    const { action } = this.spec!;
    const blocks = action.blockAssignments;
    const note =
      action.blockError ??
      action.blockRequirementError ??
      (action.pendingAttacker
        ? i18n._(msg`Attacker selected — click your blocker.`)
        : action.pendingBlocker
          ? i18n._(msg`Blocker selected — click the attacker to block.`)
          : (action.blockRestrictionHint ?? null));
    return this.stackRows(width, note, [
      ...this.undoRow(width, disabled),
      this.stackedButton(
        blocks.length > 0 ? i18n._(msg`Block with ${blocks.length}`) : i18n._(msg`No Blocks`),
        "pass-priority",
        width,
        blocks.length > 0 ? () => action.onDeclareBlockers(blocks) : action.onPassPriority,
        this.primaryRow(disabled || !!action.blockRequirementError),
      ),
    ]);
  }

  protected override buildChooseActionView(
    width: number,
    _minimal: boolean,
    disabled: boolean,
  ): ActionViewLayout {
    const { action, gameView, localPlayerId } = this.spec!;
    const stackEmpty = gameView.stack.length === 0;
    const passing = this.autopassRemainingMs != null;
    const attacking = gameView.battlefield.some((card) => card.isAttacking);
    const passLabel = passing
      ? i18n._(msg`AUTO-PASSING`)
      : stackEmpty
        ? passPriorityLabel(gameView, localPlayerId, attacking, trialPhaseLabel)
        : i18n._(msg`Resolve`);
    const endLabel = !stackEmpty
      ? i18n._(msg`Resolve all`)
      : action.isMyTurn
        ? i18n._(msg`END TURN`)
        : i18n._(msg`NEXT TURN`);

    const pass = this.stackedButton(
      passLabel,
      "pass-priority",
      width,
      action.onPassPriority,
      this.primaryRow(disabled),
    );
    const end = this.stackedButton(
      endLabel,
      "pass-end-of-turn",
      width,
      action.onPassEndTurn,
      this.secondaryRow(disabled),
    );
    if (passing) {
      this.addAutopassFill(
        pass,
        width,
        pass.buttonHeight,
        BUTTON_RADIUS,
        this.theme.appTheme["primary-foreground"],
      );
    }

    const view = this.stackRows(width, null, [...this.undoRow(width, disabled), pass, end]);
    this.priorityButtons = { pass, end };
    this.priorityViewHeight = view.height;
    return view;
  }

  private stackRows(width: number, note: string | null, rows: PromptButton[]): ActionViewLayout {
    const container = new Container();
    let y = 0;
    if (note) {
      const text = promptText(note, 12, this.theme.appTheme.foreground, {
        weight: "600",
        role: "body",
        width,
        align: "center",
      });
      text.anchor.set(0.5, 0);
      text.position.set(width / 2, 0);
      container.addChild(text);
      y = text.height + BUTTON_GAP;
    }
    for (const button of rows) {
      button.position.set(0, y);
      container.addChild(button);
      y += button.buttonHeight + BUTTON_GAP;
    }
    return { container, width, height: y - BUTTON_GAP };
  }

  private undoRow(width: number, disabled: boolean): PromptButton[] {
    const { action } = this.spec!;
    if (!action.onUndoLastAction || action.spectator) return [];
    return [
      this.stackedButton(i18n._(msg`Undo`), "undo-last-action", width, action.onUndoLastAction, {
        color: this.theme.appTheme.muted,
        foreground: this.theme.appTheme.foreground,
        disabled: disabled || !action.canUndoLastAction,
      }),
    ];
  }

  private primaryRow(disabled: boolean): RowColors {
    const { primary, "primary-foreground": foreground } = this.theme.appTheme;
    return { color: primary, foreground, disabled };
  }

  private secondaryRow(disabled: boolean): RowColors {
    const { secondary, "secondary-foreground": foreground } = this.theme.appTheme;
    return { color: secondary, foreground, disabled };
  }

  private stackedButton(
    label: string,
    binding: "pass-priority" | "pass-end-of-turn" | "undo-last-action" | null,
    width: number,
    onPress: (() => void) | undefined,
    colors: RowColors,
  ): PromptButton {
    const combo = binding && resolveCombo(binding, useKeybindingsStore.getState().overrides);
    return this.makeButton(label, onPress, {
      flat: true,
      radius: BUTTON_RADIUS,
      width,
      height: BUTTON_HEIGHT,
      paddingX: 14,
      fontSize: 14,
      fontWeight: "800",
      color: colors.color,
      backgroundColor: colors.color,
      foreground: colors.foreground,
      disabled: colors.disabled,
      shortcut: combo ? formatCombo(combo) : undefined,
    });
  }
}
