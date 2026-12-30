import type { Application } from "pixi.js";

import { BoardOverlayCanvasSurface, type BoardOverlayCanvasProps } from "./BoardOverlayCanvas";
import type { PromptLayer } from "./prompts/PromptLayer";
import type { PromptLayerCallbacks } from "./prompts/prompt.types";
import { TrialPromptLayer } from "./prompts/TrialPromptLayer";
import type { StackSpec } from "./stack/stack.types";

const NO_STACK_CARDS: StackSpec["cards"] = [];

function createTrialPromptLayer(app: Application, callbacks: PromptLayerCallbacks): PromptLayer {
  return new TrialPromptLayer(app, callbacks);
}

export function TrialBoardOverlayCanvas(props: BoardOverlayCanvasProps) {
  return (
    <BoardOverlayCanvasSurface
      {...props}
      stackSpec={{ ...props.stackSpec, cards: NO_STACK_CARDS }}
      createPromptLayer={createTrialPromptLayer}
      compactStack={false}
    />
  );
}
