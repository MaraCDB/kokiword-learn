import type { AudioPlayer } from '../audio/player';
import type { LanguageCode } from '../content/languages';
import { SUITCASES } from '../suitcases';
import type { SuitcaseId } from '../suitcases/types';
import './app.css';
import { requestLandscape } from './device';
import { createHintMemory } from './hint-memory';
import { createHome } from './home';
import { createRotateNotice } from './layout';
import { openSuitcase } from './session';

const SUITCASE_STATE = { kw: 'suitcase' };

function isSuitcaseState(state: unknown): boolean {
  return typeof state === 'object' && state !== null && 'kw' in state && state.kw === SUITCASE_STATE.kw;
}

/**
 * Builds the app inside the given root: the home with its suitcase carousel and, when a suitcase is
 * opened, its game. The browser Back button and the home button close the open suitcase and show the
 * home again. A page reloaded on a suitcase entry steps back once, so Back never lands on an inert entry.
 */
export function mountApp(root: HTMLElement, audio: AudioPlayer): void {
  root.classList.add('kw-app');
  const assetBase = import.meta.env.BASE_URL;
  let language: LanguageCode = 'it';
  let session: ReturnType<typeof openSuitcase> | null = null;
  let closing = false;
  const hint = createHintMemory();

  function open(id: SuitcaseId): void {
    const content = SUITCASES.find((suitcase) => suitcase.id === id);
    if (session || !content) return;
    history.pushState(SUITCASE_STATE, '');
    home.hide();
    session = openSuitcase(root, content, {
      audio,
      assetBase,
      language,
      hint,
      onLanguage: (code) => {
        language = code;
      },
      onHome: () => {
        if (closing) return;
        closing = true;
        history.back();
      },
    });
  }

  const home = createHome({
    suitcases: SUITCASES,
    assetBase,
    onOpen: open,
    onFirstTap: () => {
      audio.unlock();
      void requestLandscape(document, screen);
    },
    onWelcome: (welcomeLanguage) => {
      audio.unlock();
      void audio.play([`welcome/${welcomeLanguage}`]);
    },
  });
  root.append(home.element, createRotateNotice());
  window.addEventListener('popstate', () => {
    closing = false;
    if (!session) return;
    session.close();
    session = null;
    home.show();
  });
  home.show();
  if (isSuitcaseState(history.state)) history.back();
}
