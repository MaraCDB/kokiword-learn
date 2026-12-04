import type { CharacterId } from '../content/characters';
import type { LanguageCode } from '../content/languages';
import type { AudioPlayer } from '../audio/player';
import { initialState, reduce, type Effect, type GameEvent } from '../game/state';
import type { SceneView } from '../scene/view';
import type { SuitcaseContent } from '../suitcases/types';

const LABEL_LINGER_MS = 1500;

export interface Rails {
  setLanguage(code: LanguageCode): void;
  markPlaced(character: CharacterId): void;
  markUnplaced(character: CharacterId): void;
  iconRect(character: CharacterId): DOMRect;
}

/**
 * Owns the game state of one suitcase, runs the effects of each event in order and keeps the
 * singing pose in sync with the sequence that is currently playing.
 * A newer tap supersedes the sound still waiting behind an earlier leap.
 * The written name shows while a character's name plays and hides shortly after it ends.
 * A character sent back to its icon silences all playback at once and a pop plays when it arrives.
 * After `dispose` nothing is played, shown or hidden any more.
 */
export function createController(deps: {
  scene: SceneView;
  audio: AudioPlayer;
  rails: Rails;
  content: SuitcaseContent;
  language: LanguageCode;
  onLanguage(code: LanguageCode): void;
}): {
  handle(event: GameEvent): void;
  dispose(): void;
} {
  const { scene, audio, rails, content, onLanguage } = deps;
  let state = initialState(deps.language);
  let latestTurn = 0;
  let playId = 0;
  let disposed = false;
  let singer: CharacterId | null = null;
  let labelShown = false;
  let labelHideTimer: ReturnType<typeof setTimeout> | null = null;
  rails.setLanguage(deps.language);

  function cancelLabelHide(): void {
    if (labelHideTimer !== null) clearTimeout(labelHideTimer);
    labelHideTimer = null;
  }

  function hideLabel(): void {
    cancelLabelHide();
    if (labelShown) scene.hideLabel();
    labelShown = false;
  }

  function startPlay(clips: Extract<Effect, { type: 'play' }>['clips'], nextSinger: CharacterId | null): void {
    const id = ++playId;
    if (singer) scene.setSinging(singer, false);
    singer = nextSinger;
    if (nextSinger) scene.setSinging(nextSinger, true);
    if (nextSinger && clips.includes(`name/${state.language}/${nextSinger}`)) {
      cancelLabelHide();
      scene.showLabel(nextSinger, content.label(nextSinger, state.language));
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
        if (!state.placed.includes(effect.character)) continue;
        hideLabel();
        const from = rails.iconRect(effect.character);
        rails.markPlaced(effect.character);
        await scene.showCharacter(effect.character, from);
      } else if (effect.type === 'retreat') {
        stopPlayback();
        await scene.hideCharacter(effect.character, rails.iconRect(effect.character));
        if (disposed) return;
        if (!state.placed.includes(effect.character)) rails.markUnplaced(effect.character);
      } else if (turn === latestTurn) {
        startPlay(effect.clips, effect.singer);
      }
    }
  }

  return {
    handle(event) {
      if (disposed) return;
      const result = reduce(state, event, content.rules);
      state = result.state;
      if (event.type === 'tapFlag') {
        rails.setLanguage(event.language);
        onLanguage(event.language);
      }
      void run(result.effects, ++latestTurn);
    },
    dispose() {
      disposed = true;
      latestTurn++;
      playId++;
      cancelLabelHide();
      audio.stop();
      if (singer) scene.setSinging(singer, false);
      singer = null;
      labelShown = false;
      scene.hideLabel();
    },
  };
}
