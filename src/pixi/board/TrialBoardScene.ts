import type { Application } from "pixi.js";

import type { GameCanvasCallbacks } from "../types";
import { BoardScene } from "./BoardScene";
import { TrialBoardScenePresentation } from "./TrialBoardScenePresentation";

export class TrialBoardScene extends BoardScene {
  constructor(app: Application, callbacks: GameCanvasCallbacks) {
    super(app, callbacks, new TrialBoardScenePresentation());
  }
}
