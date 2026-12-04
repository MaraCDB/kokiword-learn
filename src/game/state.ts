import type { AnimalId } from '../content/animals';
import type { ClipId } from '../audio/clips';
import type { LanguageCode } from '../content/languages';

export interface GameState {
  language: LanguageCode;
  placed: ReadonlySet<AnimalId>;
}

export type GameEvent =
  | { type: 'tapIcon'; animal: AnimalId }
  | { type: 'tapAnimal'; animal: AnimalId }
  | { type: 'tapFlag'; language: LanguageCode };

export type Effect =
  | { type: 'leap'; animal: AnimalId }
  | { type: 'retreat'; animal: AnimalId }
  | { type: 'play'; clips: ClipId[]; singer: AnimalId | null };

/** Returns the starting state: Italian, no animal on the scene. */
export function initialState(): GameState {
  return { language: 'it', placed: new Set() };
}

function soundAndName(state: GameState, animal: AnimalId): Effect {
  return { type: 'play', clips: [`sound/${animal}`, `name/${state.language}/${animal}`], singer: animal };
}

/** Applies an event to the state without mutating it and returns the new state with the effects to run. */
export function reduce(state: GameState, event: GameEvent): { state: GameState; effects: Effect[] } {
  switch (event.type) {
    case 'tapIcon': {
      if (state.placed.has(event.animal)) {
        const placed = new Set(state.placed);
        placed.delete(event.animal);
        return {
          state: { ...state, placed },
          effects: [{ type: 'retreat', animal: event.animal }, { type: 'play', clips: ['pop'], singer: null }],
        };
      }
      return {
        state: { ...state, placed: new Set(state.placed).add(event.animal) },
        effects: [
          { type: 'leap', animal: event.animal },
          { type: 'play', clips: [`sound/${event.animal}`], singer: event.animal },
        ],
      };
    }
    case 'tapAnimal':
      return { state, effects: [soundAndName(state, event.animal)] };
    case 'tapFlag':
      return {
        state: { ...state, language: event.language },
        effects: [{ type: 'play', clips: [`welcome/${event.language}`], singer: null }],
      };
  }
}
