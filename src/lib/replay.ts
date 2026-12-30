import { applyStateDelta, diffStateDelta } from "@/lib/stateDelta";
import type { GameViewDto } from "@/protocol/game";

/** One change of the board as this seat saw it. */
export interface ReplayFrame {
  /** The newest checkpoint; it goes back when the game was rewound. */
  checkpoint: number;
  /** The whole state on the first frame, a patch on the one before it after that. */
  state: unknown;
}

export interface ReplayGame {
  version: 1;
  gameId: string;
  gameNumber: number;
  slot: string;
  frames: ReplayFrame[];
}

/** Bookkeeping that grows with the game and that no board shows. */
type RecordedState = Omit<
  GameViewDto,
  "checkpoints" | "decisionHistory" | "restoreVote" | "snapshotRecording"
>;

function recordedState(view: GameViewDto): RecordedState {
  const state: Partial<GameViewDto> = { ...view };
  delete state.checkpoints;
  delete state.decisionHistory;
  delete state.restoreVote;
  delete state.snapshotRecording;
  return state as RecordedState;
}

export class ReplayRecorder {
  readonly frames: ReplayFrame[] = [];
  private last: RecordedState | null = null;

  add(view: GameViewDto): void {
    const state = recordedState(view);
    const checkpoint = Math.max(0, ...(view.checkpoints ?? []).map((entry) => entry.checkpointId));
    if (!this.last) {
      this.frames.push({ checkpoint, state });
    } else {
      const patch = diffStateDelta(this.last, state);
      if (patch === undefined) return;
      this.frames.push({ checkpoint, state: patch });
    }
    this.last = state;
  }
}

/** Every state of a recorded game, with the checkpoint list cut down to its newest id. */
export function replayStates(game: ReplayGame): GameViewDto[] {
  let state: unknown = null;
  return game.frames.map((frame, index) => {
    state = index === 0 ? frame.state : applyStateDelta(state, frame.state);
    return {
      ...(state as RecordedState),
      checkpoints: [
        {
          checkpointId: frame.checkpoint,
          turn: 0,
          step: "untap",
          activePlayerId: "",
          label: "",
          log: [],
        },
      ],
    } as unknown as GameViewDto;
  });
}

async function pipe(data: BlobPart, through: CompressionStream | DecompressionStream) {
  const stream = new Blob([data]).stream().pipeThrough(through);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function packReplay(game: ReplayGame): Promise<string> {
  const bytes = await pipe(JSON.stringify(game), new CompressionStream("gzip"));
  let text = "";
  for (let at = 0; at < bytes.length; at += 0x8000) {
    text += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  }
  return btoa(text);
}

export async function unpackReplay(payload: string): Promise<ReplayGame> {
  const bytes = Uint8Array.from(atob(payload), (char) => char.charCodeAt(0));
  const json = new TextDecoder().decode(await pipe(bytes, new DecompressionStream("gzip")));
  const game = JSON.parse(json) as ReplayGame;
  if (game.version !== 1 || !Array.isArray(game.frames) || game.frames.length === 0) {
    throw new Error("This replay cannot be read.");
  }
  return game;
}
