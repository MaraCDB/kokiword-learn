import type { AudioPlayer } from '../audio/player';
import type { LanguageCode } from '../content/languages';
import { SUITCASES } from '../suitcases';
import './app.css';
import { hasTouchAsMainPointer, requestLandscape } from './device';
import { createHintMemory } from './hint-memory';
import { QUIZ_ASSETS } from '../quiz/quiz-suitcase';
import { openQuiz } from '../quiz/quiz-session';
import { createHome, type HomeEntryId } from './home';
import { createRotateNotice } from './layout';
import { createParentButtons } from './parent-buttons';
import { openSuitcase } from './session';
import './desktop-frame.css';

const SUITCASE_STATE = { kw: 'suitcase' };
const QUIZ_STATE = { kw: 'quiz' };
const QUIZ_ENTRY = { name: 'Quiz', closedImage: QUIZ_ASSETS.closed, questionImage: QUIZ_ASSETS.question };

function isSessionState(state: unknown): boolean {
  return (
    typeof state === 'object' && state !== null && 'kw' in state && (state.kw === SUITCASE_STATE.kw || state.kw === QUIZ_STATE.kw)
  );
}

/**
 * Builds the app inside the given root: the home with its suitcase carousel and, when a suitcase is
 * opened, its game, or the quiz of the mystery suitcase. The browser Back button and the home button close
 * the open suitcase or quiz and show the home again. A page reloaded on a suitcase or quiz entry steps back
 * once, so Back never lands on an inert entry.
 */
export function mountApp(root: HTMLElement, audio: AudioPlayer): void {
  root.classList.add('kw-app');
  const assetBase = import.meta.env.BASE_URL;
  let language: LanguageCode = 'it';
  let session: { close(): void } | null = null;
  let closing = false;
  const hint = createHintMemory();

  function goHome(): void {
    if (closing) return;
    closing = true;
    history.back();
  }

  function open(id: HomeEntryId): void {
    if (session) return;
    if (id === 'quiz') {
      history.pushState(QUIZ_STATE, '');
      home.hide();
      session = openQuiz(root, { audio, language, suitcases: SUITCASES, onHome: goHome });
      return;
    }
    const content = SUITCASES.find((suitcase) => suitcase.id === id);
    if (!content) return;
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
      onHome: goHome,
    });
  }

  const home = createHome({
    suitcases: SUITCASES,
    quiz: QUIZ_ENTRY,
    assetBase,
    onOpen: open,
    onFirstTap: () => {
      audio.unlock();
      if (hasTouchAsMainPointer(window)) void requestLandscape(document, screen);
    },
    onWelcome: (welcomeLanguage) => {
      audio.unlock();
      void audio.play([`welcome/${welcomeLanguage}`]);
    },
  });
  home.element.append(
    createParentButtons({
      getLanguage: () => language,
      openWindow: (url, target, features) => {
        window.open(url, target, features);
      },
      navigate: (url) => {
        location.href = url;
      },
    }),
  );
  root.append(home.element, createRotateNotice());
  window.addEventListener('popstate', () => {
    closing = false;
    if (!session) return;
    session.close();
    session = null;
    home.show();
  });
  home.show();
  if (isSessionState(history.state)) history.back();
}
