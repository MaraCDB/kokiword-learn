import type { AnimalId } from '../content/animals';
import type { LanguageCode } from '../content/languages';
import type { AudioPlayer } from '../audio/player';
import { initialState, reduce, type Effect, type GameEvent } from '../game/state';
import type { SceneView } from '../scene/view';

export interface Rails {
  setLanguage(code: LanguageCode): void;
  markPlaced(animal: AnimalId): void;
  iconRect(animal: AnimalId): DOMRect;
}

/**
 * Owns the game state, runs the effects of each event in order and keeps the
 * singing pose in sync with the sequence that is currently playing.
 * A newer tap supersedes the sound still waiting behind an earlier leap.
 */
export function createController(deps: { scene: SceneView; audio: AudioPlayer; rails: Rails }): {
  handle(event: GameEvent): void;
} {
  const { scene, audio, rails } = deps;
  let state = initialState();
  let latestTurn = 0;
  let playId = 0;
  let singer: AnimalId | null = null;

  function startPlay(clips: Extract<Effect, { type: 'play' }>['clips'], nextSinger: AnimalId | null): void {
    const id = ++playId;
    if (singer) scene.setSinging(singer, false);
    singer = nextSinger;
    if (nextSinger) scene.setSinging(nextSinger, true);
    void audio.play(clips).then(() => {
      if (id === playId && singer) {
        scene.setSinging(singer, false);
        singer = null;
      }
    });
  }

  async function run(effects: Effect[], turn: number): Promise<void> {
    for (const effect of effects) {
      if (effect.type === 'leap') {
        const from = rails.iconRect(effect.animal);
        rails.markPlaced(effect.animal);
        await scene.showAnimal(effect.animal, from);
      } else if (turn === latestTurn) {
        startPlay(effect.clips, effect.singer);
      }
    }
  }

  return {
    handle(event) {
      const result = reduce(state, event);
      state = result.state;
      if (event.type === 'tapFlag') rails.setLanguage(event.language);
      void run(result.effects, ++latestTurn);
    },
  };
}
