import { useCallback, useEffect, useRef } from "react";

const SETTLE_PX = 4;
const CLICK_ANSWER_MS = 1000;

/**
 * Playing a card slides its neighbour under a pointer that has not moved. `isResting` stays true
 * from an answer given by click until the pointer moves again.
 */
export function useRestingPointer(answering: boolean, onRest: () => void): () => boolean {
  const pressed = useRef<{ x: number; y: number; at: number } | null>(null);
  const resting = useRef(false);
  const onRestRef = useRef(onRest);

  useEffect(() => {
    onRestRef.current = onRest;
  }, [onRest]);

  useEffect(() => {
    const press = (event: PointerEvent) => {
      pressed.current = { x: event.clientX, y: event.clientY, at: Date.now() };
    };
    const move = (event: PointerEvent) => {
      const from = pressed.current;
      if (!from || Math.hypot(event.clientX - from.x, event.clientY - from.y) < SETTLE_PX) return;
      pressed.current = null;
      resting.current = false;
    };
    window.addEventListener("pointerdown", press, true);
    window.addEventListener("pointermove", move, true);
    return () => {
      window.removeEventListener("pointerdown", press, true);
      window.removeEventListener("pointermove", move, true);
    };
  }, []);

  useEffect(() => {
    if (!answering || !pressed.current) return;
    if (Date.now() - pressed.current.at > CLICK_ANSWER_MS) return;
    resting.current = true;
    onRestRef.current();
  }, [answering]);

  return useCallback(() => resting.current, []);
}
