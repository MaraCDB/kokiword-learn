import { ANIMAL_IDS, animalLabel, type AnimalId } from '../content/animals';
import type { CharacterId } from '../content/characters';
import type { LanguageCode } from '../content/languages';
import type { AudioPlayer } from '../audio/player';
import { PARCO_RULES } from '../game/rules';
import { initialState, reduce, type Effect, type GameEvent } from '../game/state';
import type { SceneView } from '../scene/view';

const LABEL_LINGER_MS = 1500;

function asAnimal(character: CharacterId | null): AnimalId | null {
  return ANIMAL_IDS.find((animal) => animal === character) ?? null;
}

export interface Rails {
  setLanguage(code: LanguageCode): void;
  markPlaced(animal: AnimalId): void;
  markUnplaced(animal: AnimalId): void;
  iconRect(animal: AnimalId): DOMRect;
}

/**
 * Owns the game state, runs the effects of each event in order and keeps the
 * singing pose in sync with the sequence that is currently playing.
 * A newer tap supersedes the sound still waiting behind an earlier leap.
 * The written name shows while an animal's name plays and hides shortly after it ends.
 * An animal sent back to its icon silences all playback at once and a pop plays when it arrives.
 */
export function createController(deps: { scene: SceneView; audio: AudioPlayer; rails: Rails }): {
  handle(event: GameEvent): void;
} {
  const { scene, audio, rails } = deps;
  let state = initialState();
  let latestTurn = 0;
  let playId = 0;
  let singer: AnimalId | null = null;
  let labelShown = false;
  let labelHideTimer: ReturnType<typeof setTimeout> | null = null;

  function cancelLabelHide(): void {
    if (labelHideTimer !== null) clearTimeout(labelHideTimer);
    labelHideTimer = null;
  }

  function hideLabel(): void {
    cancelLabelHide();
    if (labelShown) scene.hideLabel();
    labelShown = false;
  }

  function startPlay(clips: Extract<Effect, { type: 'play' }>['clips'], nextSinger: AnimalId | null): void {
    const id = ++playId;
    if (singer) scene.setSinging(singer, false);
    singer = nextSinger;
    if (nextSinger) scene.setSinging(nextSinger, true);
    if (nextSinger && clips.includes(`name/${state.language}/${nextSinger}`)) {
      cancelLabelHide();
      scene.showLabel(nextSinger, animalLabel(nextSinger, state.language));
      labelShown = true;
    } else {
      hideLabel();
    }
    void audio.play(clips).then(() => {
      if (id !== playId) return;
      if (singer) {
        scene.setSinging(singer, false);
        singer = null;
      }
      if (labelShown) labelHideTimer = setTimeout(hideLabel, LABEL_LINGER_MS);
    });
  }

  function stopPlayback(): void {
    playId++;
    audio.stop();
    if (singer) scene.setSinging(singer, false);
    singer = null;
    hideLabel();
  }

  async function run(effects: Effect[], turn: number): Promise<void> {
    for (const effect of effects) {
      if (effect.type === 'leap') {
        const animal = asAnimal(effect.character);
        if (!animal) continue;
        hideLabel();
        const from = rails.iconRect(animal);
        rails.markPlaced(animal);
        await scene.showCharacter(animal, from);
      } else if (effect.type === 'retreat') {
        const animal = asAnimal(effect.character);
        if (!animal) continue;
        stopPlayback();
        await scene.hideCharacter(animal, rails.iconRect(animal));
        if (!state.placed.includes(animal)) rails.markUnplaced(animal);
      } else if (turn === latestTurn) {
        startPlay(effect.clips, asAnimal(effect.singer));
      }
    }
  }

  return {
    handle(event) {
      const result = reduce(state, event, PARCO_RULES);
      state = result.state;
      if (event.type === 'tapFlag') rails.setLanguage(event.language);
      void run(result.effects, ++latestTurn);
    },
  };
}
