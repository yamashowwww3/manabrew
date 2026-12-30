import { CARD_H, CARD_W } from "@/components/game/game.constants";
import type { PlayZoneRect } from "../types";
import { TRIAL_LIFE_WIDTH_PX, TRIAL_STACK_WIDTH_PX, trialSideLanes } from "./trialLanes";

const FIELD_FILL = 0.84;
const PERMANENT_FILL = 0.72;
const LAND_FILL = 0.86;
const TILE_FILL = 0.82;
const MIN_SHRINK = 0.7;
const CARD_GAP_PX = 8;
const SIDE_PAD_PX = 14;
const PERMANENTS_MIN_FRAC = 0.2;
const PERMANENTS_MAX_FRAC = 0.42;

export type TrialRow = "creature" | "permanent" | "land";

export interface TrialCard {
  id: string;
  row: TrialRow;
  tapped: boolean;
  /** Cards tucked behind this one: attachments and merged duplicates. */
  tucked: number;
}

export interface TrialPlacement {
  x: number;
  y: number;
  scale: number;
}

export interface TrialArrangement {
  positions: Map<string, TrialPlacement>;
  tiles: { width: number; height: number; placements: Map<string, { x: number; y: number }> };
  /** X of the line between permanents and creatures, or null with no permanents. */
  dividerX: number | null;
  field: PlayZoneRect;
}

export interface TrialArrangementInput {
  zone: PlayZoneRect;
  mirrored: boolean;
  cards: TrialCard[];
  tileKeys: string[];
  tuckStep: number;
}

export function trialFieldScale(fieldHeight: number): number {
  return (fieldHeight * FIELD_FILL) / CARD_H;
}

interface RowSpec {
  cards: TrialCard[];
  left: number;
  right: number;
  lane: PlayZoneRect;
  scale: number;
  align: "start" | "center";
}

function pitchFor(row: RowSpec, scale: number): number {
  const turnable = row.align === "center" || row.cards.some((card) => card.tapped);
  return (turnable ? CARD_H : CARD_W) * scale + CARD_GAP_PX;
}

function placeRow(row: RowSpec, tuckStep: number, positions: Map<string, TrialPlacement>): void {
  const count = row.cards.length;
  if (count === 0) return;
  const available = Math.max(1, row.right - row.left);
  const upright = CARD_W * row.scale + CARD_GAP_PX;
  const shrink = Math.max(MIN_SHRINK, Math.min(1, available / (count * upright)));
  const scale = row.scale * shrink;
  const halfTurned = (CARD_H * scale) / 2;
  const span = Math.max(0, available - halfTurned * 2);
  const pitch = Math.min(pitchFor(row, scale), count > 1 ? span / (count - 1) : Infinity);
  const used = pitch * (count - 1);
  const start =
    row.align === "center" ? row.left + available / 2 - used / 2 : row.left + halfTurned;
  const centerY = row.lane.y + row.lane.height / 2;
  row.cards.forEach((card, index) => {
    positions.set(card.id, {
      x: start + pitch * index,
      y: centerY + (Math.min(card.tucked, 3) * tuckStep * scale) / 2,
      scale,
    });
  });
}

export function arrangeTrialSide(input: TrialArrangementInput): TrialArrangement {
  const { zone, mirrored, cards, tileKeys, tuckStep } = input;
  const lanes = trialSideLanes(zone, mirrored);
  const { field, lands } = lanes;
  const of = (row: TrialRow) => cards.filter((card) => card.row === row);
  const positions = new Map<string, TrialPlacement>();

  const tileHeight = lands.height * TILE_FILL;
  const tileWidth = (tileHeight * CARD_W) / CARD_H;
  const tileStep = tileWidth + CARD_GAP_PX;
  const tilesLeft = lands.x + lands.width - SIDE_PAD_PX - tileStep * tileKeys.length;
  const placements = new Map(
    tileKeys.map((key, index) => [
      key,
      { x: tilesLeft + tileStep * index, y: lands.y + (lands.height - tileHeight) / 2 },
    ]),
  );

  placeRow(
    {
      cards: of("land"),
      left: lands.x + TRIAL_LIFE_WIDTH_PX + SIDE_PAD_PX,
      right: tilesLeft - SIDE_PAD_PX,
      lane: lands,
      scale: (lands.height * LAND_FILL) / CARD_H,
      align: "start",
    },
    0,
    positions,
  );

  const permanents = of("permanent");
  const permanentScale = (field.height * PERMANENT_FILL) / CARD_H;
  const fieldRight = field.x + field.width - TRIAL_STACK_WIDTH_PX - SIDE_PAD_PX;
  const permanentRow: RowSpec = {
    cards: permanents,
    left: field.x + SIDE_PAD_PX,
    right: fieldRight,
    lane: field,
    scale: permanentScale,
    align: "start",
  };
  const wanted = permanents.length * pitchFor(permanentRow, permanentScale) + SIDE_PAD_PX * 2;
  const permanentsWidth = Math.min(
    field.width * PERMANENTS_MAX_FRAC,
    Math.max(field.width * PERMANENTS_MIN_FRAC, wanted),
  );
  const dividerX = permanents.length > 0 ? field.x + permanentsWidth : null;
  if (dividerX !== null) {
    placeRow({ ...permanentRow, right: dividerX - SIDE_PAD_PX }, tuckStep, positions);
  }

  placeRow(
    {
      cards: of("creature"),
      left: (dividerX ?? field.x) + SIDE_PAD_PX,
      right: fieldRight,
      lane: field,
      scale: trialFieldScale(field.height),
      align: "center",
    },
    tuckStep,
    positions,
  );

  return {
    positions,
    tiles: { width: tileWidth, height: tileHeight, placements },
    dividerX,
    field,
  };
}
