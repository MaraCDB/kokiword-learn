import type { ClipId } from '../audio/clips';
import type { CharacterId } from '../content/characters';
import type { LanguageCode } from '../content/languages';
import type { SuitcaseRules } from './rules';

export interface GameState {
  language: LanguageCode;
  placed: readonly CharacterId[];
}

export type GameEvent =
  | { type: 'tapIcon'; character: CharacterId }
  | { type: 'tapCharacter'; character: CharacterId }
  | { type: 'tapFlag'; language: LanguageCode };

export type Effect =
  | { type: 'leap'; character: CharacterId }
  | { type: 'retreat'; character: CharacterId }
  | { type: 'play'; clips: ClipId[]; singer: CharacterId | null };

/** Returns the starting state: no character on the scene, in the given language (Italian by default). */
export function initialState(language: LanguageCode = 'it'): GameState {
  return { language, placed: [] };
}

function retreatEffects(character: CharacterId): Effect[] {
  return [{ type: 'retreat', character }, { type: 'play', clips: ['pop'], singer: null }];
}

/** Applies an event to the state without mutating it and returns the new state with the effects to run. */
export function reduce(state: GameState, event: GameEvent, rules: SuitcaseRules): { state: GameState; effects: Effect[] } {
  switch (event.type) {
    case 'tapIcon': {
      const { character } = event;
      if (state.placed.includes(character)) {
        return {
          state: { ...state, placed: state.placed.filter((placedCharacter) => placedCharacter !== character) },
          effects: retreatEffects(character),
        };
      }
      const forcedExit = rules.maxOnStage !== null && state.placed.length >= rules.maxOnStage ? state.placed[0] : null;
      const remaining = forcedExit === null ? state.placed : state.placed.slice(1);
      return {
        state: { ...state, placed: [...remaining, character] },
        effects: [
          ...(forcedExit === null ? [] : retreatEffects(forcedExit)),
          { type: 'leap', character },
          { type: 'play', clips: rules.entryClips(character), singer: rules.entrySinger ? character : null },
        ],
      };
    }
    case 'tapCharacter':
      return {
        state,
        effects: [{ type: 'play', clips: rules.tapClips(event.character, state.language), singer: event.character }],
      };
    case 'tapFlag':
      return {
        state: { ...state, language: event.language },
        effects: [{ type: 'play', clips: [`language/${event.language}`], singer: null }],
      };
  }
}
