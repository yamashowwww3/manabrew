import { useMemo } from "react";
import type { Application } from "pixi.js";

import { BoardCanvasSurface, type BoardCanvasProps } from "./BoardCanvas";
import type { BoardScene } from "./board/BoardScene";
import { TRIAL_BATTLEFIELD_LAYOUT } from "./board/TrialBattlefieldLayout";
import { TrialBoardScene } from "./board/TrialBoardScene";
import type { GameCanvasCallbacks } from "./types";

function createTrialBoardScene(app: Application, callbacks: GameCanvasCallbacks): BoardScene {
  return new TrialBoardScene(app, callbacks);
}

export function TrialBoardCanvas({ regions, ...props }: BoardCanvasProps) {
  const plainRegions = useMemo(
    () => regions.map((region) => ({ ...region, playmat: undefined, playmatSettings: undefined })),
    [regions],
  );
  return (
    <BoardCanvasSurface
      {...props}
      regions={plainRegions}
      layoutPolicy={TRIAL_BATTLEFIELD_LAYOUT}
      createScene={createTrialBoardScene}
    />
  );
}
