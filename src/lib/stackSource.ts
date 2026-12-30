import type { CardDto } from "@/protocol/game";

/** A spell's own card sits on the stack, which the engine reports as no zone at all. */
export function isAbilitySource(source: CardDto): boolean {
  return source.zone != null;
}
