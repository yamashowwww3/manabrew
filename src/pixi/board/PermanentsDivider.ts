import { Graphics, type Container } from "pixi.js";
import { hexToNum } from "../colorUtils";
import type { PlayZoneRect } from "../types";

const DASH_PX = 5;
const GAP_PX = 5;
const LINE_ALPHA = 0.45;
const INSET_PX = 14;

export class PermanentsDivider {
  private readonly gfx = new Graphics();
  private lastKey = "";

  constructor(parent: Container) {
    this.gfx.eventMode = "none";
    this.gfx.zIndex = -5;
    parent.addChild(this.gfx);
  }

  draw(x: number | null, field: PlayZoneRect, color: string): void {
    const key = `${x},${field.y},${field.height},${color}`;
    if (key === this.lastKey) return;
    this.lastKey = key;
    this.gfx.clear();
    if (x === null) return;
    const bottom = field.y + field.height - INSET_PX;
    for (let y = field.y + INSET_PX; y < bottom; y += DASH_PX + GAP_PX) {
      this.gfx.moveTo(x, y).lineTo(x, Math.min(bottom, y + DASH_PX));
    }
    this.gfx.stroke({ color: hexToNum(color), width: 1, alpha: LINE_ALPHA });
  }
}
