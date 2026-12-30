import { useState, type RefObject } from "react";

import type { BoardOverlayCanvasProps } from "@/pixi/BoardOverlayCanvas";
import { TrialBoardCanvas } from "@/pixi/TrialBoardCanvas";
import { TrialBoardOverlayCanvas } from "@/pixi/TrialBoardOverlayCanvas";
import type { BoardCanvasProps } from "@/pixi/BoardCanvas";
import type { BoardScene } from "@/pixi/board/BoardScene";
import { trialLanes } from "@/pixi/board/trialLanes";
import { useElementSize } from "@/hooks/useElementSize";
import { TrialBoardBackdrop } from "./TrialBoardBackdrop";
import { TrialPhaseBar } from "./TrialPhaseBar";
import { TrialRewindNotice } from "./TrialRewindNotice";
import { TrialStackPanel } from "./TrialStackPanel";
import { TrialZonePeek } from "./TrialZonePeek";
import type { TrialHoverCard } from "./trial.types";

interface TrialGameSceneProps {
  battlefieldContainerRef?: RefObject<HTMLDivElement | null>;
  board: Omit<BoardCanvasProps, "onSceneChange">;
  overlay: Omit<BoardOverlayCanvasProps, "scene">;
  onHoverCard: TrialHoverCard;
}

export function TrialGameScene({
  battlefieldContainerRef,
  board,
  overlay,
  onHoverCard,
}: TrialGameSceneProps) {
  const [scene, setScene] = useState<BoardScene | null>(null);
  const [surfaceRef, size] = useElementSize<HTMLDivElement>();
  const lanes = size && trialLanes(size.width, size.height);
  return (
    <>
      <div ref={surfaceRef} className="absolute inset-0">
        {lanes && <TrialBoardBackdrop lanes={lanes} />}
      </div>
      <div ref={battlefieldContainerRef} className="absolute inset-0 z-10 overflow-hidden">
        <TrialBoardCanvas {...board} onSceneChange={setScene} />
      </div>
      {lanes && (
        <>
          <TrialPhaseBar lane={lanes.phase} />
          <TrialStackPanel
            lanes={lanes}
            stack={overlay.stackSpec}
            onHoverStack={overlay.onHoverStack}
            onTargetSpell={overlay.onTargetSpell}
            onHoverCard={onHoverCard}
          />
          <TrialZonePeek lanes={lanes} />
        </>
      )}
      <div className="pointer-events-none absolute inset-0 z-[9000]">
        <TrialBoardOverlayCanvas {...overlay} scene={scene} />
      </div>
      <TrialRewindNotice />
    </>
  );
}
