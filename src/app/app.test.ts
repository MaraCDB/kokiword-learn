import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AudioPlayer } from '../audio/player';
import { ANIMAL_IDS, ANIMAL_NAMES } from '../content/animals';
import { SEA_SOUND_CREDITS, SOUND_CREDITS } from '../content/credits';
import { SEA_ANIMAL_IDS, SEA_ANIMAL_NAMES } from '../content/sea-animals';
import type { HomeEntryId } from './home';
import { mountApp } from './app';
import { hasTouchAsMainPointer, requestLandscape } from './device';

vi.mock('./device', () => ({
  hasTouchAsMainPointer: vi.fn(() => false),
  requestLandscape: vi.fn(() => Promise.resolve()),
}));

function createAudio(): AudioPlayer {
  return {
    unlock: vi.fn(),
    preload: vi.fn(() => Promise.resolve()),
    play: vi.fn(() => Promise.resolve('ended' as const)),
    stop: vi.fn(),
  };
}

function mount(audio = createAudio()) {
  const root = document.createElement('div');
  mountApp(root, audio);
  return { root, audio };
}

function openFromHome(root: HTMLElement, id: HomeEntryId): void {
  root.querySelector<HTMLElement>(`.kw-case[data-suitcase="${id}"]`)?.click();
}

function goBack(): void {
  window.dispatchEvent(new PopStateEvent('popstate', { state: null }));
}

describe('mountApp', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    history.replaceState(null, '');
    vi.spyOn(history, 'back').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it('marks the root and shows the home with the carousel and the rotate notice', () => {
    const { root } = mount();
    expect(root.classList.contains('kw-app')).toBe(true);
    expect(root.querySelectorAll('.kw-case')).toHaveLength(5);
    expect(root.querySelectorAll('.kw-welcome')).toHaveLength(6);
    expect(root.querySelector('.kw-frame')).toBeNull();
    expect(root.querySelector('.kw-rotate-text')?.textContent).toBe('Gira il telefono');
  });

  it('shows the parent buttons only on the home', () => {
    const { root } = mount();
    const buttons = root.querySelector<HTMLElement>('.kw-parent-buttons');
    expect(buttons?.querySelectorAll('button')).toHaveLength(2);
    expect(buttons?.closest('[hidden]')).toBeNull();
    openFromHome(root, 'parco');
    expect(buttons?.closest('[hidden]')).not.toBeNull();
    goBack();
    expect(buttons?.closest('[hidden]')).toBeNull();
  });

  it('builds flags, icons, suitcase and credits when the parco is opened', () => {
    const { root } = mount();
    openFromHome(root, 'parco');
    expect(root.querySelectorAll('.kw-flag')).toHaveLength(6);
    expect(root.querySelectorAll('.kw-icon')).toHaveLength(5);
    expect(root.querySelector('.kw-closed')).not.toBeNull();
    const credits = root.querySelector('.kw-credits')?.textContent ?? '';
    expect(credits).toContain('Crediti');
    expect(credits).toContain('Voci: Google (Chrome)');
    expect(root.querySelector('.kw-credits-note')?.textContent).toBe(
      "Suoni modificati: tagliati, normalizzati e convertiti in MP3. Le versioni modificate sono distribuite con la stessa licenza dell'originale.",
    );
    expect(credits).not.toContain('provvisorio');
    for (const animal of ANIMAL_IDS) {
      const { title, author, license, licenseUrl, url } = SOUND_CREDITS[animal];
      expect(credits).toContain(`${ANIMAL_NAMES[animal].it}: ${title}, ${author}, ${license} (${licenseUrl}), ${url}`);
    }
  });

  it('lists the Parco credit lines first, then the credited forest sounds, then one line per sea sound', () => {
    const { root } = mount();
    openFromHome(root, 'parco');
    const lines = [...root.querySelectorAll('.kw-credit')].map((item) => item.textContent);
    expect(lines).toHaveLength(ANIMAL_IDS.length + 2 + SEA_ANIMAL_IDS.length);
    expect(lines.slice(0, ANIMAL_IDS.length)).toEqual(
      ANIMAL_IDS.map((animal) => {
        const { title, author, license, licenseUrl, url } = SOUND_CREDITS[animal];
        return `${ANIMAL_NAMES[animal].it}: ${title}, ${author}, ${license} (${licenseUrl}), ${url}`;
      }),
    );
    expect(lines.slice(ANIMAL_IDS.length, ANIMAL_IDS.length + 2)).toEqual([
      'gufo: Strix aluco male, Vianney Bajart, CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/), https://commons.wikimedia.org/wiki/File:Strix_aluco_male.oga',
      'grillo: Gryllus campestris 02 (HS), Harald Süpfle, CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0/), https://commons.wikimedia.org/wiki/File:Gryllus_campestris_02_(HS).ogg',
    ]);
    const seaLines = lines.slice(ANIMAL_IDS.length + 2);
    expect(seaLines).toEqual(
      SEA_ANIMAL_IDS.map((animal) => {
        const { title, author, license, licenseUrl, url } = SEA_SOUND_CREDITS[animal];
        return `${SEA_ANIMAL_NAMES[animal].it}: ${title}, ${author}, ${license} (${licenseUrl}), ${url}`;
      }),
    );
    expect(seaLines[2]).toBe("balena: Thar'she blows, kaekhor, CC0 (https://creativecommons.org/publicdomain/zero/1.0/), https://freesound.org/people/kaekhor/sounds/533985/");
  });

  it('unlocks the audio synchronously on the first tap on the home', () => {
    const { root, audio } = mount();
    openFromHome(root, 'parco');
    expect(audio.unlock).toHaveBeenCalledTimes(1);
  });

  it('asks for fullscreen on the first tap of a touch device', () => {
    vi.mocked(hasTouchAsMainPointer).mockReturnValueOnce(true);
    const { root } = mount();
    openFromHome(root, 'parco');
    expect(requestLandscape).toHaveBeenCalledWith(document, screen);
  });

  it('never asks for fullscreen on a PC, and still unlocks the audio', () => {
    const { root, audio } = mount();
    openFromHome(root, 'parco');
    expect(requestLandscape).not.toHaveBeenCalled();
    expect(audio.unlock).toHaveBeenCalledTimes(1);
  });

  it('unlocks the audio again on the touchend that follows a tap which opened the suitcase', () => {
    const { root, audio } = mount();
    const suitcase = root.querySelector<HTMLElement>('.kw-case[data-suitcase="parco"]');
    const track = root.querySelector<HTMLElement>('.kw-track');
    if (track) Object.assign(track, { setPointerCapture: vi.fn() });
    suitcase?.dispatchEvent(Object.assign(new MouseEvent('pointerdown', { bubbles: true }), { pointerType: 'touch', pointerId: 1 }));
    track?.dispatchEvent(Object.assign(new MouseEvent('pointerup', { bubbles: true }), { pointerType: 'touch', pointerId: 1 }));
    expect(root.querySelector('.kw-frame')).not.toBeNull();
    expect(audio.unlock).toHaveBeenCalledTimes(1);
    const touchPoint = { clientX: 100 };
    suitcase?.dispatchEvent(
      Object.assign(new Event('touchend', { bubbles: true }), { touches: [], changedTouches: [touchPoint] }),
    );
    expect(audio.unlock).toHaveBeenCalledTimes(2);
  });

  it('selects Italian at start and moves the selection on a flag tap', () => {
    const { root, audio } = mount();
    openFromHome(root, 'parco');
    const flags = root.querySelectorAll<HTMLElement>('.kw-flag');
    expect(root.querySelector('.kw-flag-selected')).toBe(flags[0]);
    flags[4].click();
    expect(root.querySelector('.kw-flag-selected')).toBe(flags[4]);
    expect(audio.play).toHaveBeenCalledWith(['language/de']);
  });

  it('plays the welcome of a tapped bubble after unlocking the audio and keeps the game language', () => {
    const { root, audio } = mount();
    root.querySelector<HTMLElement>('.kw-welcome[data-language="fr"]')?.click();
    expect(audio.play).toHaveBeenCalledWith(['welcome/fr']);
    const unlockOrder = vi.mocked(audio.unlock).mock.invocationCallOrder[0];
    const playOrder = vi.mocked(audio.play).mock.invocationCallOrder[0];
    expect(unlockOrder).toBeLessThan(playOrder);
    openFromHome(root, 'parco');
    expect(root.querySelector('.kw-flag-selected')).toBe(root.querySelectorAll('.kw-flag')[0]);
  });

  it('opens the teatro with 10 digits, one more history entry and the home hidden', () => {
    const { root } = mount();
    const historyLength = history.length;
    openFromHome(root, 'teatro');
    expect(root.querySelectorAll('.kw-icon')).toHaveLength(10);
    expect(history.length).toBe(historyLength + 1);
    expect(root.querySelector<HTMLElement>('.kw-home')?.hidden).toBe(true);
  });

  it('opens the bosco with 5 icons and plays the owl sound on the owl icon', async () => {
    const { root, audio } = mount();
    openFromHome(root, 'bosco');
    await vi.advanceTimersByTimeAsync(1600);
    expect(root.querySelectorAll('.kw-icon')).toHaveLength(5);
    root.querySelector<HTMLElement>('.kw-icon')?.click();
    await vi.advanceTimersByTimeAsync(1000);
    expect(audio.play).toHaveBeenLastCalledWith(['sound/owl']);
  });

  it('opens the mare with 5 icons and plays the whale sound on the whale icon', async () => {
    const { root, audio } = mount();
    openFromHome(root, 'mare');
    await vi.advanceTimersByTimeAsync(1600);
    const icons = root.querySelectorAll<HTMLElement>('.kw-icon');
    expect(icons).toHaveLength(5);
    icons[2].click();
    await vi.advanceTimersByTimeAsync(1000);
    expect(audio.play).toHaveBeenLastCalledWith(['sound/whale']);
  });

  it('closes the suitcase on the home button and Back, keeps the language for the next suitcase', async () => {
    const { root } = mount();
    openFromHome(root, 'teatro');
    await vi.advanceTimersByTimeAsync(1600);
    root.querySelectorAll<HTMLElement>('.kw-flag')[5].click();
    root.querySelector<HTMLElement>('.kw-icon')?.click();
    expect(root.querySelectorAll('.kw-icon-placed')).toHaveLength(1);
    root.querySelector<HTMLElement>('.kw-home-button')?.click();
    expect(history.back).toHaveBeenCalledTimes(1);
    goBack();
    expect(root.querySelector('.kw-frame')).toBeNull();
    expect(root.querySelector<HTMLElement>('.kw-home')?.hidden).toBe(false);

    openFromHome(root, 'parco');
    const flags = root.querySelectorAll<HTMLElement>('.kw-flag');
    expect(root.querySelector('.kw-flag-selected')).toBe(flags[5]);
    expect(root.querySelectorAll('.kw-icon-placed')).toHaveLength(0);
  });

  it('steps back only once on a double tap on the home button and again after the suitcase closed', async () => {
    const { root } = mount();
    openFromHome(root, 'teatro');
    await vi.advanceTimersByTimeAsync(1600);
    const homeButton = root.querySelector<HTMLElement>('.kw-home-button');
    homeButton?.click();
    homeButton?.click();
    expect(history.back).toHaveBeenCalledTimes(1);
    goBack();
    openFromHome(root, 'parco');
    await vi.advanceTimersByTimeAsync(1600);
    root.querySelector<HTMLElement>('.kw-home-button')?.click();
    expect(history.back).toHaveBeenCalledTimes(2);
  });

  it('closes during the opening without errors and stops the sound', async () => {
    const { root, audio } = mount();
    openFromHome(root, 'parco');
    await vi.advanceTimersByTimeAsync(600);
    goBack();
    expect(root.querySelector('.kw-frame')).toBeNull();
    expect(audio.stop).toHaveBeenCalled();
    await expect(vi.runAllTimersAsync()).resolves.toBeDefined();
  });

  it('keeps a single rotate notice across opening, closing and reopening, also on the home', () => {
    const { root } = mount();
    expect(root.querySelectorAll('.kw-rotate')).toHaveLength(1);
    openFromHome(root, 'parco');
    expect(root.querySelectorAll('.kw-rotate')).toHaveLength(1);
    goBack();
    expect(root.querySelectorAll('.kw-rotate')).toHaveLength(1);
    openFromHome(root, 'parco');
    expect(root.querySelectorAll('.kw-rotate')).toHaveLength(1);
  });

  it('ignores a second open while a suitcase is open', () => {
    const { root } = mount();
    const historyLength = history.length;
    openFromHome(root, 'parco');
    openFromHome(root, 'teatro');
    expect(root.querySelectorAll('.kw-frame')).toHaveLength(1);
    expect(history.length).toBe(historyLength + 1);
  });

  it('steps back once when mounted on a suitcase entry and keeps the home on the popstate that follows', () => {
    history.replaceState({ kw: 'suitcase' }, '');
    const replaceState = vi.spyOn(history, 'replaceState');
    const { root } = mount();
    expect(history.back).toHaveBeenCalledTimes(1);
    expect(replaceState).not.toHaveBeenCalled();
    goBack();
    expect(root.querySelector('.kw-frame')).toBeNull();
    expect(root.querySelector<HTMLElement>('.kw-home')?.hidden).toBe(false);
  });

  it('opens the quiz from the mystery suitcase and pushes a quiz entry', () => {
    const { root } = mount();
    const pushState = vi.spyOn(history, 'pushState');
    openFromHome(root, 'quiz');
    expect(pushState).toHaveBeenCalledExactlyOnceWith({ kw: 'quiz' }, '');
    expect(history.state).toEqual({ kw: 'quiz' });
    expect(root.querySelector<HTMLElement>('.kw-home')?.hidden).toBe(true);
    expect(root.querySelector('.kw-quiz-frame')).not.toBeNull();
    expect(root.querySelector('.kw-frame')).toBeNull();
  });

  it('closes the quiz on popstate and shows the home', () => {
    const { root } = mount();
    openFromHome(root, 'quiz');
    goBack();
    expect(root.querySelector('.kw-quiz-frame')).toBeNull();
    expect(root.querySelector<HTMLElement>('.kw-home')?.hidden).toBe(false);
  });

  it('closes the quiz through the home button and Back, once', () => {
    const { root } = mount();
    openFromHome(root, 'quiz');
    const homeButton = root.querySelector<HTMLElement>('.kw-quiz-side-home');
    homeButton?.click();
    homeButton?.click();
    expect(history.back).toHaveBeenCalledTimes(1);
    goBack();
    expect(root.querySelector('.kw-quiz-frame')).toBeNull();
  });

  it('steps back once when mounted on a quiz entry', () => {
    history.replaceState({ kw: 'quiz' }, '');
    const { root } = mount();
    expect(history.back).toHaveBeenCalledTimes(1);
    goBack();
    expect(root.querySelector('.kw-quiz-frame')).toBeNull();
    expect(root.querySelector<HTMLElement>('.kw-home')?.hidden).toBe(false);
  });

  it('ignores a second open while the quiz is open', () => {
    const { root } = mount();
    const historyLength = history.length;
    openFromHome(root, 'quiz');
    openFromHome(root, 'parco');
    openFromHome(root, 'quiz');
    expect(root.querySelectorAll('.kw-quiz-frame')).toHaveLength(1);
    expect(root.querySelector('.kw-frame')).toBeNull();
    expect(history.length).toBe(historyLength + 1);
  });

  it('does not step back when mounted on a normal entry', () => {
    mount();
    expect(history.back).not.toHaveBeenCalled();
  });

  it('keeps the home on a popstate towards a suitcase entry when no suitcase is open', () => {
    const { root } = mount();
    window.dispatchEvent(new PopStateEvent('popstate', { state: { kw: 'suitcase' } }));
    expect(root.querySelector('.kw-frame')).toBeNull();
    expect(root.querySelector<HTMLElement>('.kw-home')?.hidden).toBe(false);
  });
});
