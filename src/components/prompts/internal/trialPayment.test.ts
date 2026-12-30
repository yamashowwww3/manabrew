import { beforeEach, describe, expect, it } from "vitest";

import type { PaymentAction } from "@/protocol/prompts/common";
import type { Prompt } from "@/protocol";
import { usePromptPreferencesStore } from "@/stores/usePromptPreferencesStore";
import { trialPayment } from "./trialPayment";

const payment = (canConfirmFromPool: boolean, actions: unknown[] = [], cardId = "elf") =>
  ({
    input: {
      type: "payManaCost",
      cancellable: true,
      presentation: { title: "", targets: [] },
      cardId,
      cardName: cardId,
      manaCost: "{G}",
      canConfirmFromPool,
      actions: actions as PaymentAction[],
    },
  }) as unknown as Prompt;

describe("trialPayment", () => {
  beforeEach(() => usePromptPreferencesStore.getState().setFullControl(false));

  it("taps for the cost, then confirms it", () => {
    const first = payment(false);
    expect(trialPayment(first, null)).toMatchObject({ respond: { type: "pay", auto: true } });
    expect(trialPayment(payment(true), first)).toMatchObject({
      respond: { type: "pay", auto: false },
    });
  });

  it("asks instead of retrying when tapping did not cover the cost", () => {
    const first = payment(false);
    expect(trialPayment(payment(false), first)).toEqual({ kind: "force-show" });
    expect(trialPayment(payment(false, [], "other"), first).kind).toBe("auto");
  });

  it("asks when the cost can be paid in more than one way", () => {
    const convoke = { id: "1", type: "useResource", cardId: "elf", resource: "convoke" };
    expect(trialPayment(payment(true, [convoke]), null)).toEqual({ kind: "force-show" });
  });

  it("asks under full control", () => {
    usePromptPreferencesStore.getState().setFullControl(true);
    expect(trialPayment(payment(true), null)).toEqual({ kind: "force-show" });
  });
});
