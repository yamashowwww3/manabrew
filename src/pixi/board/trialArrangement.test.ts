import { describe, expect, it } from "vitest";
import { CARD_H, CARD_W } from "@/components/game/game.constants";
import { TRIAL_LIFE_WIDTH_PX, TRIAL_STACK_WIDTH_PX, trialLanes, trialZones } from "./trialLanes";
import { arrangeTrialSide, type TrialCard, type TrialRow } from "./trialArrangement";

const WIDTH = 1320;
const HEIGHT = 900;
const zones = trialZones(WIDTH, HEIGHT);
const lanes = trialLanes(WIDTH, HEIGHT);

function cards(row: TrialRow, count: number, extra: Partial<TrialCard> = {}): TrialCard[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `${row}-${index}`,
    row,
    tapped: false,
    tucked: 0,
    ...extra,
  }));
}

function arrange(
  list: TrialCard[],
  mirrored = false,
  tileKeys = ["library", "graveyard", "exile"],
) {
  return arrangeTrialSide({
    zone: mirrored ? zones.opponent : zones.self,
    mirrored,
    cards: list,
    tileKeys,
    tuckStep: 16,
  });
}

describe("trial lanes", () => {
  it("stacks the lanes from the opponent's hand down to the player's hand without overlap", () => {
    const order = [
      lanes.opponent.hand,
      lanes.opponent.lands,
      lanes.opponent.field,
      lanes.phase,
      lanes.self.field,
      lanes.self.lands,
      lanes.self.hand,
    ];
    for (let i = 1; i < order.length; i++) {
      expect(order[i]!.y).toBeGreaterThanOrEqual(order[i - 1]!.y + order[i - 1]!.height - 0.01);
    }
    const last = order[order.length - 1]!;
    expect(last.y + last.height).toBeCloseTo(HEIGHT, 3);
  });
});

describe("arrangeTrialSide", () => {
  it("keeps permanents left of the divider and creatures right of it", () => {
    const { positions, dividerX } = arrange([
      ...cards("permanent", 3),
      ...cards("creature", 4),
      ...cards("land", 5),
    ]);
    expect(dividerX).not.toBeNull();
    for (let i = 0; i < 3; i++) expect(positions.get(`permanent-${i}`)!.x).toBeLessThan(dividerX!);
    for (let i = 0; i < 4; i++) {
      expect(positions.get(`creature-${i}`)!.x).toBeGreaterThan(dividerX!);
    }
  });

  it.each([false, true])("puts every card inside its own lane (mirrored: %s)", (mirrored) => {
    const side = mirrored ? lanes.opponent : lanes.self;
    const { positions } = arrange(
      [...cards("permanent", 2), ...cards("creature", 3), ...cards("land", 6)],
      mirrored,
    );
    for (const [id, point] of positions) {
      const lane = id.startsWith("land") ? side.lands : side.field;
      const half = (CARD_H * point.scale) / 2;
      expect(point.y - half).toBeGreaterThanOrEqual(lane.y - 0.01);
      expect(point.y + half).toBeLessThanOrEqual(lane.y + lane.height + 0.01);
    }
  });

  it("does not move the other lands when one is tapped", () => {
    const list = cards("land", 6);
    const before = arrange(list).positions;
    list[2] = { ...list[2]!, tapped: true };
    const after = arrange(list).positions;
    expect(after.get("land-0")!.x).toBeCloseTo(before.get("land-0")!.x, 3);
  });

  it("keeps crowded rows clear of the life total, the zone tiles and the stack", () => {
    const { positions, tiles } = arrange([...cards("creature", 18), ...cards("land", 16)]);
    const tileLeft = Math.min(...[...tiles.placements.values()].map((tile) => tile.x));
    for (const [id, point] of positions) {
      const half = (CARD_W * point.scale) / 2;
      if (id.startsWith("land")) {
        expect(point.x - half).toBeGreaterThan(lanes.self.lands.x + TRIAL_LIFE_WIDTH_PX);
        expect(point.x + half).toBeLessThan(tileLeft);
      } else {
        expect(point.x + half).toBeLessThan(
          lanes.self.field.x + lanes.self.field.width - TRIAL_STACK_WIDTH_PX,
        );
      }
    }
  });

  it("shrinks a crowded creature row but not past the readable limit", () => {
    const few = arrange(cards("creature", 3)).positions.get("creature-0")!.scale;
    const many = arrange(cards("creature", 30)).positions.get("creature-0")!.scale;
    expect(many).toBeLessThan(few);
    expect(many).toBeGreaterThanOrEqual(few * 0.7 - 1e-6);
  });

  it("lays the zone tiles out left to right inside the land lane", () => {
    const { tiles } = arrange([], true, ["library", "graveyard", "exile", "revealed"]);
    const xs = [...tiles.placements.values()].map((tile) => tile.x);
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
    expect(xs[xs.length - 1]! + tiles.width).toBeLessThan(
      lanes.opponent.lands.x + lanes.opponent.lands.width,
    );
  });
});
