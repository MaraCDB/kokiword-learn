export interface HintMemory {
  readonly done: boolean;
  markDone(): void;
}

/** Remembers, for as long as the page stays open, whether a character has been tapped. */
export function createHintMemory(): HintMemory {
  let done = false;
  return {
    get done() {
      return done;
    },
    markDone() {
      done = true;
    },
  };
}
