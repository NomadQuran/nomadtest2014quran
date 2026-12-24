/**
 * Teacher-style sequencer for the Qa'idah page reader.
 *
 * Walks a list of printed cells in order, holding the highlight on each one
 * while its recording plays, then pausing so the learner can echo it back. This
 * is the read-after-me loop the Qa'idah teaching apps use, so the pacing has to
 * be driven by the real clip length rather than a fixed timeout.
 *
 * Cells without a verified recording are still walked, just silently, at a
 * steady read-along pace — never with a substituted sound.
 */

import {
  cellAudioDuration,
  playCellAudio,
  resolveCellAudio,
  stopCellAudio,
} from "@/lib/nooraniCellAudio";

/** Read-along pacing when a cell has no verified recording. */
export const SILENT_CELL_MS = 900;

export interface QaidaPlayOptions {
  /** Playback speed; 0.75 is the "slow" teaching pace. */
  rate?: number | undefined;
  /** How many times each cell is heard before moving on. */
  repeatEach?: number | undefined;
  /** Leave a silent gap of the clip's own length for the learner to repeat. */
  echo?: boolean | undefined;
  /** Extra pause between cells, in ms. */
  gapMs?: number | undefined;
  /** Keep looping the whole sequence until stopped. */
  loop?: boolean | undefined;
}

export interface QaidaPlayCallbacks {
  /** Fired as each cell becomes active; `echoing` marks the learner's turn. */
  onCell?: ((key: string, state: { echoing: boolean }) => void) | undefined;
  onDone?: (() => void) | undefined;
}

/** A running sequence. Calling `stop` cancels it and silences audio. */
export interface QaidaSequence {
  stop: () => void;
  readonly stopped: boolean;
}

const sleep = (ms: number, seq: { stopped: boolean }) =>
  new Promise<void>((resolve) => {
    if (ms <= 0 || seq.stopped) return resolve();
    const t = setTimeout(resolve, ms);
    const tick = setInterval(() => {
      if (seq.stopped) {
        clearTimeout(t);
        clearInterval(tick);
        resolve();
      }
    }, 60);
    setTimeout(() => clearInterval(tick), ms + 80);
  });

/**
 * Plays the given cell keys in order. Returns immediately with a handle; the
 * walk continues in the background until it finishes or is stopped.
 */
export function playQaidaSequence(
  keys: string[],
  options: QaidaPlayOptions = {},
  callbacks: QaidaPlayCallbacks = {},
): QaidaSequence {
  const state = { stopped: false };
  const handle: QaidaSequence = {
    stop: () => {
      state.stopped = true;
      stopCellAudio();
    },
    get stopped() {
      return state.stopped;
    },
  };

  const rate = options.rate ?? 1;
  const repeats = Math.max(1, options.repeatEach ?? 1);
  const gap = options.gapMs ?? 120;

  void (async () => {
    do {
      for (const key of keys) {
        if (state.stopped) break;
        const audio = resolveCellAudio(key);

        for (let pass = 0; pass < repeats; pass++) {
          if (state.stopped) break;
          callbacks.onCell?.(key, { echoing: false });

          if (audio) await playCellAudio(audio, { rate });
          else await sleep(SILENT_CELL_MS, state);

          if (state.stopped) break;

          if (options.echo) {
            const own = cellAudioDuration(audio);
            const echoMs = Math.round(((own ?? SILENT_CELL_MS / 1000) / rate) * 1000);
            callbacks.onCell?.(key, { echoing: true });
            await sleep(echoMs, state);
          }

          if (pass < repeats - 1) await sleep(gap, state);
        }

        if (!state.stopped) await sleep(gap, state);
      }
    } while (options.loop && !state.stopped);

    if (!state.stopped) callbacks.onDone?.();
  })();

  return handle;
}
