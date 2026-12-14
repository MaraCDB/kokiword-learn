import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createParentButtons,
  feedbackMailto,
  holdToActivate,
  LONG_PRESS_MS,
  type ParentButtonsDeps,
} from './parent-buttons';

function fire(target: HTMLElement, type: string, properties: object = {}): Event {
  const event = Object.assign(new Event(type, { bubbles: true, cancelable: true }), properties);
  target.dispatchEvent(event);
  return event;
}

function hold(button: HTMLElement, milliseconds: number): void {
  fire(button, 'pointerdown');
  vi.advanceTimersByTime(milliseconds);
}

function createDeps(language: ParentButtonsDeps['getLanguage'] = () => 'it'): ParentButtonsDeps {
  return { getLanguage: language, openWindow: vi.fn(), navigate: vi.fn() };
}

describe('holdToActivate', () => {
  let button: HTMLButtonElement;
  let onActivate: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(() => {
    vi.useFakeTimers();
    button = document.createElement('button');
    onActivate = vi.fn<() => void>();
    holdToActivate(button, onActivate);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('does nothing on a quick tap', () => {
    hold(button, 500);
    fire(button, 'pointerup');
    button.click();
    expect(onActivate).not.toHaveBeenCalled();
  });

  it('activates on release after 2 seconds held', () => {
    hold(button, LONG_PRESS_MS - 1);
    fire(button, 'pointerup');
    expect(onActivate).not.toHaveBeenCalled();

    hold(button, LONG_PRESS_MS);
    expect(onActivate).not.toHaveBeenCalled();
    expect(button.classList.contains('kw-armed')).toBe(true);
    fire(button, 'pointerup');
    expect(onActivate).toHaveBeenCalledTimes(1);
    fire(button, 'pointerup');
    expect(onActivate).toHaveBeenCalledTimes(1);
  });

  it('clears both classes on release, also after activation', () => {
    hold(button, LONG_PRESS_MS);
    fire(button, 'pointerup');
    expect(button.classList.contains('kw-pressing')).toBe(false);
    expect(button.classList.contains('kw-armed')).toBe(false);
  });

  it('cancels when the finger leaves the button', () => {
    hold(button, 1000);
    fire(button, 'pointerleave');
    vi.advanceTimersByTime(LONG_PRESS_MS);
    fire(button, 'pointerup');
    expect(onActivate).not.toHaveBeenCalled();
    expect(button.classList.contains('kw-armed')).toBe(false);
  });

  it('cancels when the pointer is cancelled after the ring is full', () => {
    hold(button, LONG_PRESS_MS);
    fire(button, 'pointercancel');
    fire(button, 'pointerup');
    expect(onActivate).not.toHaveBeenCalled();
    expect(button.classList.contains('kw-pressing')).toBe(false);
    expect(button.classList.contains('kw-armed')).toBe(false);
  });

  it('fills the ring only while pressed', () => {
    fire(button, 'pointerdown');
    expect(button.classList.contains('kw-pressing')).toBe(true);
    fire(button, 'pointerup');
    expect(button.classList.contains('kw-pressing')).toBe(false);
  });

  it('releases the implicit pointer capture so leaving the button is detected on touch', () => {
    const releasePointerCapture = vi.fn();
    button.hasPointerCapture = () => true;
    button.releasePointerCapture = releasePointerCapture;
    fire(button, 'pointerdown', { pointerId: 7 });
    expect(releasePointerCapture).toHaveBeenCalledWith(7);
  });

  it('prevents the long-touch menu', () => {
    expect(fire(button, 'contextmenu').defaultPrevented).toBe(true);
  });
});

describe('feedbackMailto', () => {
  it('writes the device data at the bottom of the mail', () => {
    const mailto = feedbackMailto({
      version: 'abc1234 2026-12-13',
      userAgent: 'UA/1.0',
      screenWidth: 844,
      screenHeight: 390,
      language: 'ja',
    });
    const prefix = 'mailto:mara.melchiori@gmail.com?subject=KoKiWord%3A%20problema%20o%20idea&body=';
    expect(mailto.startsWith(prefix)).toBe(true);
    const body = decodeURIComponent(mailto.slice(prefix.length));
    expect(body.startsWith("Scrivi qui il problema o l'idea:\n\n\n\n---\n")).toBe(true);
    expect(body.endsWith('Versione: abc1234 2026-12-13\nBrowser e dispositivo: UA/1.0\nSchermo: 844x390\nLingua: ja')).toBe(true);
  });
});

describe('createParentButtons', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function heldAndReleased(button: HTMLElement): void {
    hold(button, LONG_PRESS_MS);
    fire(button, 'pointerup');
  }

  it('labels the two buttons for parents', () => {
    const labels = [...createParentButtons(createDeps()).querySelectorAll('button')].map((button) =>
      button.getAttribute('aria-label'),
    );
    expect(labels).toEqual(['Suggerimenti per Mara, tieni premuto', 'Sito di Mara, tieni premuto']);
  });

  it('opens the site in a new tab without opener', () => {
    const deps = createDeps();
    const site = createParentButtons(deps).querySelector<HTMLElement>('.kw-parent-site');
    heldAndReleased(site!);
    expect(deps.openWindow).toHaveBeenCalledWith('https://maramelchiori.it/', '_blank', 'noopener');
    expect(deps.navigate).not.toHaveBeenCalled();
  });

  it('opens the mail with the current language', () => {
    const deps = createDeps(() => 'fr');
    const feedback = createParentButtons(deps).querySelector<HTMLElement>('.kw-parent-feedback');
    heldAndReleased(feedback!);
    expect(deps.navigate).toHaveBeenCalledTimes(1);
    expect(vi.mocked(deps.navigate).mock.calls[0]?.[0]).toContain('Lingua%3A%20fr');
    expect(deps.openWindow).not.toHaveBeenCalled();
  });

  it('does nothing on a quick tap', () => {
    const deps = createDeps();
    for (const button of createParentButtons(deps).querySelectorAll<HTMLElement>('button')) {
      hold(button, 300);
      fire(button, 'pointerup');
      button.click();
    }
    expect(deps.navigate).not.toHaveBeenCalled();
    expect(deps.openWindow).not.toHaveBeenCalled();
  });
});
