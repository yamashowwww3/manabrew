import { beforeEach, describe, expect, it } from "vitest";

import type { Prompt, PromptOutput } from "@/protocol";
import type { CheckpointDto } from "@/protocol/game";
import type { ClientGameView } from "@/stores/gameStore.types";
import { ChoiceLog } from "@/lib/choiceLog";

const CAST = { id: "cast", type: "cast", cardId: "spell", mode: { type: "normal" }, label: "Cast" };
const LAND = {
  id: "land",
  type: "cast",
  cardId: "forest",
  mode: { type: "normal" },
  label: "Play",
};

let log: ChoiceLog;
let checkpoints: CheckpointDto[];
let stack: { controllerId: string }[];

function answer(
  type: Prompt["input"]["type"],
  output: { type: string; actionId?: string },
  decision: string,
  actions: unknown[] = [],
) {
  const view = {
    gameId: "game",
    checkpoints,
    stack,
    zones: [
      { cards: [{ id: "forest", visibility: "visible", types: ["Land"] }] },
      { cards: [{ id: "spell", visibility: "visible", types: ["Creature"] }] },
    ],
  } as unknown as ClientGameView;
  const prompt = { input: { type, actions } } as unknown as Prompt;
  log.note(prompt, output as PromptOutput["output"], view, "me");
  record("me", decision);
}

function record(decidingPlayerId: string, decision: string) {
  const checkpointId = checkpoints.length + 1;
  checkpoints = [
    ...checkpoints,
    {
      checkpointId,
      turn: 1,
      step: "main1",
      activePlayerId: "me",
      decision,
      decidingPlayerId,
      log: [],
    },
  ];
}

const act = (actionId: string) =>
  answer("chooseAction", { type: "act", actionId }, "Play an action", [CAST, LAND]);
const pass = (actions: unknown[] = []) =>
  answer("chooseAction", { type: "pass" }, "Pass priority", actions);
const pay = () => log.whileAutomatic(() => answer("payManaCost", { type: "pay" }, "Pay mana"));
const target = () => log.undoTarget(checkpoints, "me")?.checkpointId;

describe("ChoiceLog", () => {
  beforeEach(() => {
    log = new ChoiceLog();
    checkpoints = [];
    stack = [];
  });

  it("goes back to before the cast once the creature has resolved", () => {
    act("land");
    act("cast");
    pay();
    pay();
    stack = [{ controllerId: "me" }];
    pass([CAST]);
    expect(target()).toBe(2);
  });

  it("counts the targets of a spell as part of casting it", () => {
    act("cast");
    answer("chooseBoardTargets", { type: "boardTargets" }, "Choose targets");
    expect(target()).toBe(1);
    pay();
    expect(target()).toBe(1);
  });

  it("goes back to a choice made while something resolves", () => {
    act("cast");
    pay();
    pass();
    answer("chooseCards", { type: "chooseCardsDecision" }, "Choose cards");
    expect(target()).toBe(4);
  });

  it("goes back to a choice made for a land's trigger", () => {
    act("land");
    answer("chooseBoardTargets", { type: "boardTargets" }, "Choose targets");
    expect(target()).toBe(2);
  });

  it("goes back to a pass only when there was something else to do", () => {
    act("land");
    pass();
    expect(target()).toBe(1);
    pass([CAST]);
    expect(target()).toBe(3);
  });

  it("skips answers the game gave for the player and everything the opponent did", () => {
    act("land");
    log.whileAutomatic(() =>
      answer("chooseCards", { type: "chooseCardsDecision" }, "Choose cards"),
    );
    record("bot", "Play an action");
    expect(target()).toBe(1);
  });

  it("forgets the abandoned line after a rewind", () => {
    act("land");
    pass([CAST]);
    checkpoints = checkpoints.slice(0, 1);
    pass();
    expect(target()).toBe(1);
  });

  it("has nothing to undo before the first choice", () => {
    pass();
    expect(target()).toBeUndefined();
  });
});
