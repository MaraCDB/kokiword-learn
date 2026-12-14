import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { QUIZ_ASSETS } from '../quiz/quiz-suitcase';
import { SUITCASES } from '../suitcases';
import { TAP_SLOP_PX, carouselStyle, createHome } from './home';

const HOME_CSS = readFileSync(join(import.meta.dirname, 'home.css'), 'utf8');

function pointerEvent(type: string, clientX: number, pointerType: string): MouseEvent {
  return Object.assign(new MouseEvent(type, { clientX, bubbles: true }), { pointerType, pointerId: 1 });
}

function touchEvent(type: string, clientX: number): Event {
  const point = { clientX };
  return Object.assign(new Event(type, { bubbles: true }), { touches: [point], changedTouches: [point] });
}

function rectAround(center: number): DOMRect {
  return new DOMRect(center - 50, 0, 100, 100);
}

function mountHome() {
  const onOpen = vi.fn();
  const onFirstTap = vi.fn();
  const onWelcome = vi.fn();
  const home = createHome({
    suitcases: SUITCASES,
    quiz: { name: 'Quiz', closedImage: QUIZ_ASSETS.closed, questionImage: QUIZ_ASSETS.question },
    assetBase: '/base/',
    onOpen,
    onFirstTap,
    onWelcome,
  });
  document.body.append(home.element);
  const track = home.element.querySelector<HTMLElement>('.kw-track');
  const cases = [...home.element.querySelectorAll<HTMLElement>('.kw-case')];
  if (!track) throw new Error('track missing');
  const scrollTo = vi.fn();
  Object.assign(track, { scrollTo, setPointerCapture: vi.fn() });
  vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(rectAround(500));
  const placeCenteredOn = (centeredIndex: number) => {
    cases.forEach((suitcase, index) => {
      vi.spyOn(suitcase, 'getBoundingClientRect').mockReturnValue(rectAround(500 + (index - centeredIndex) * 400));
    });
  };
  placeCenteredOn(0);
  return { home, track, cases, onOpen, onFirstTap, onWelcome, scrollTo, placeCenteredOn };
}

describe('carouselStyle', () => {
  it('is full at the centre and fades to 0.7 and 0.55 at a full track width', () => {
    expect(carouselStyle(0, 800)).toEqual({ scale: 1, opacity: 1 });
    expect(carouselStyle(800, 800)).toEqual({ scale: 0.7, opacity: 0.55 });
  });

  it('stops shrinking beyond half a track width', () => {
    expect(carouselStyle(400, 800)).toEqual(carouselStyle(5000, 800));
  });
});

describe('createHome', () => {
  it('builds one named suitcase and one dot per suitcase and the 6 welcomes', () => {
    const { home, cases } = mountHome();
    expect(cases).toHaveLength(5);
    expect(cases.map((suitcase) => suitcase.dataset.suitcase)).toEqual(['parco', 'teatro', 'bosco', 'mare', 'quiz']);
    expect(cases.map((suitcase) => suitcase.getAttribute('aria-label'))).toEqual([...SUITCASES.map((suitcase) => suitcase.name), 'Quiz']);
    expect(cases[1].querySelector('img')?.getAttribute('src')).toBe('/base/assets/suitcases/teatro-closed.webp');
    expect(home.element.querySelectorAll('.kw-dots i')).toHaveLength(5);
    expect(home.element.querySelectorAll('.kw-welcome')).toHaveLength(6);
  });

  it('puts the pulsing question mark on the mystery suitcase', () => {
    const { cases } = mountHome();
    expect(cases[4].querySelector('img.kw-quiz-question')?.getAttribute('src')).toBe('/base/assets/quiz/closed-question.webp');
    expect(cases[4].querySelector('img:not(.kw-quiz-question)')?.getAttribute('src')).toBe('/base/assets/quiz/closed.webp');
    expect(cases[0].querySelector('.kw-quiz-question')).toBeNull();
  });

  it('opens the quiz when the mystery suitcase is centred and tapped', () => {
    const { track, cases, onOpen, placeCenteredOn } = mountHome();
    placeCenteredOn(4);
    cases[4].dispatchEvent(pointerEvent('pointerdown', 500, 'touch'));
    track.dispatchEvent(pointerEvent('pointerup', 500, 'touch'));
    expect(onOpen).toHaveBeenCalledExactlyOnceWith('quiz');
  });

  it('pulses the question mark slowly and stops the pulse for reduced motion', () => {
    expect(HOME_CSS).toMatch(/\.kw-case \.kw-quiz-question \{[^}]*animation:[^;}]*2s/);
    expect(HOME_CSS).toMatch(/to \{\s*transform: scale\(1\.08\)/);
    const reducedMotion = HOME_CSS.match(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/)?.[1] ?? '';
    expect(reducedMotion).toMatch(/\.kw-quiz-question \{[^}]*animation:\s*none/);
  });

  it('pulses the question mark around the question mark itself', () => {
    expect(HOME_CSS).toMatch(/\.kw-case \.kw-quiz-question \{[^}]*transform-origin:\s*49\.7%\s*15\.1%/);
  });

  it('calls onFirstTap once on two clicks', () => {
    const { home, onFirstTap } = mountHome();
    home.element.click();
    home.element.click();
    expect(onFirstTap).toHaveBeenCalledTimes(1);
  });

  it('opens the centred suitcase on a tap that moves at most the slop', () => {
    const { track, cases, onOpen } = mountHome();
    cases[0].dispatchEvent(pointerEvent('pointerdown', 100, 'touch'));
    track.dispatchEvent(pointerEvent('pointerup', 103, 'touch'));
    expect(onOpen).toHaveBeenCalledExactlyOnceWith('parco');
    cases[0].dispatchEvent(pointerEvent('pointerdown', 100, 'touch'));
    track.dispatchEvent(pointerEvent('pointerup', 100 + TAP_SLOP_PX, 'touch'));
    expect(onOpen).toHaveBeenCalledTimes(2);
  });

  it('calls onFirstTap on the first pointer tap, before the click that may never arrive', () => {
    const { track, cases, onFirstTap } = mountHome();
    cases[0].dispatchEvent(pointerEvent('pointerdown', 100, 'touch'));
    track.dispatchEvent(pointerEvent('pointerup', 100, 'touch'));
    expect(onFirstTap).toHaveBeenCalledTimes(1);
  });

  it('calls onFirstTap again on the touchend after a pointer tap, then stops', () => {
    const { home, track, cases, onFirstTap } = mountHome();
    cases[0].dispatchEvent(pointerEvent('pointerdown', 100, 'touch'));
    track.dispatchEvent(pointerEvent('pointerup', 100, 'touch'));
    expect(onFirstTap).toHaveBeenCalledTimes(1);
    cases[0].dispatchEvent(touchEvent('touchend', 100));
    expect(onFirstTap).toHaveBeenCalledTimes(2);
    cases[0].dispatchEvent(touchEvent('touchend', 100));
    home.element.click();
    cases[0].dispatchEvent(pointerEvent('pointerdown', 100, 'touch'));
    track.dispatchEvent(pointerEvent('pointerup', 100, 'touch'));
    expect(onFirstTap).toHaveBeenCalledTimes(2);
  });

  it('does not settle the first tap on the touchend of a swipe, only on one within the slop', () => {
    const { track, cases, onFirstTap } = mountHome();
    cases[0].dispatchEvent(touchEvent('touchstart', 100));
    cases[0].dispatchEvent(touchEvent('touchend', 100 + TAP_SLOP_PX + 1));
    expect(onFirstTap).not.toHaveBeenCalled();
    cases[0].dispatchEvent(touchEvent('touchstart', 100));
    cases[0].dispatchEvent(touchEvent('touchend', 100 + TAP_SLOP_PX));
    expect(onFirstTap).toHaveBeenCalledTimes(1);
    cases[0].dispatchEvent(pointerEvent('pointerdown', 100, 'touch'));
    track.dispatchEvent(pointerEvent('pointerup', 100, 'touch'));
    expect(onFirstTap).toHaveBeenCalledTimes(1);
  });

  it('keeps calling onFirstTap on pointer taps until a click or touchend confirms the gesture', () => {
    const { track, cases, onFirstTap } = mountHome();
    for (let tap = 0; tap < 2; tap++) {
      cases[0].dispatchEvent(pointerEvent('pointerdown', 100, 'touch'));
      track.dispatchEvent(pointerEvent('pointerup', 100, 'touch'));
    }
    expect(onFirstTap).toHaveBeenCalledTimes(2);
    cases[0].click();
    expect(onFirstTap).toHaveBeenCalledTimes(3);
  });

  it('does nothing when the pointer moved more than the slop', () => {
    const { track, cases, onOpen, scrollTo } = mountHome();
    cases[0].dispatchEvent(pointerEvent('pointerdown', 100, 'touch'));
    track.dispatchEvent(pointerEvent('pointerup', 130, 'touch'));
    expect(onOpen).not.toHaveBeenCalled();
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('brings a side suitcase to the centre without opening it', () => {
    const { track, cases, onOpen, scrollTo } = mountHome();
    track.scrollLeft = 0;
    cases[1].dispatchEvent(pointerEvent('pointerdown', 900, 'touch'));
    track.dispatchEvent(pointerEvent('pointerup', 901, 'touch'));
    expect(onOpen).not.toHaveBeenCalled();
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ left: 400, behavior: 'smooth' });
  });

  it('opens the second suitcase once it is the centred one', () => {
    const { track, cases, onOpen, placeCenteredOn } = mountHome();
    placeCenteredOn(1);
    cases[1].dispatchEvent(pointerEvent('pointerdown', 500, 'touch'));
    track.dispatchEvent(pointerEvent('pointerup', 500, 'touch'));
    expect(onOpen).toHaveBeenCalledExactlyOnceWith('teatro');
  });

  it('ignores a press that did not start on a suitcase', () => {
    const { track, onOpen, scrollTo } = mountHome();
    track.dispatchEvent(pointerEvent('pointerdown', 100, 'touch'));
    track.dispatchEvent(pointerEvent('pointerup', 100, 'touch'));
    expect(onOpen).not.toHaveBeenCalled();
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('drags the carousel with the mouse only', () => {
    const { track, cases } = mountHome();
    track.scrollLeft = 50;
    cases[0].dispatchEvent(pointerEvent('pointerdown', 300, 'mouse'));
    expect(track.classList.contains('dragging')).toBe(true);
    track.dispatchEvent(pointerEvent('pointermove', 260, 'mouse'));
    expect(track.scrollLeft).toBe(90);
    track.dispatchEvent(pointerEvent('pointerup', 260, 'mouse'));
    expect(track.classList.contains('dragging')).toBe(false);

    cases[0].dispatchEvent(pointerEvent('pointerdown', 300, 'touch'));
    track.dispatchEvent(pointerEvent('pointermove', 100, 'touch'));
    expect(track.scrollLeft).toBe(90);
  });

  it('marks the dot of the suitcase nearest to the centre on scroll', () => {
    const { home, track, placeCenteredOn } = mountHome();
    const dots = [...home.element.querySelectorAll('.kw-dots i')];
    track.dispatchEvent(new Event('scroll'));
    expect(dots.map((dot) => dot.classList.contains('on'))).toEqual([true, false, false, false, false]);
    placeCenteredOn(1);
    track.dispatchEvent(new Event('scroll'));
    expect(dots.map((dot) => dot.classList.contains('on'))).toEqual([false, true, false, false, false]);
  });

  it('opens the suitcase on a click without a pointer and ignores a pointer click', () => {
    const { cases, onOpen } = mountHome();
    cases[1].dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    expect(onOpen).not.toHaveBeenCalled();
    cases[1].click();
    expect(onOpen).toHaveBeenCalledExactlyOnceWith('teatro');
  });

  it('hides and shows the home and keeps the scroll position', () => {
    const { home, track } = mountHome();
    track.scrollLeft = 120;
    home.hide();
    expect(home.element.hidden).toBe(true);
    track.scrollLeft = 0;
    home.show();
    expect(home.element.hidden).toBe(false);
    expect(track.scrollLeft).toBe(120);
  });

  it('tells the tapped welcome language without opening a suitcase, and hops until the animation ends', () => {
    const { home, onWelcome, onOpen } = mountHome();
    const bubble = home.element.querySelector<HTMLElement>('.kw-welcome[data-language="es"]');
    bubble?.click();
    expect(onWelcome).toHaveBeenCalledTimes(1);
    expect(onWelcome).toHaveBeenCalledWith('es');
    expect(onOpen).not.toHaveBeenCalled();
    expect(bubble?.classList.contains('kw-welcome--hop')).toBe(true);
    bubble?.dispatchEvent(new Event('animationend'));
    expect(bubble?.classList.contains('kw-welcome--hop')).toBe(false);
  });

  describe('a press that starts on a welcome', () => {
    function pressWelcome() {
      const mounted = mountHome();
      const bubble = mounted.home.element.querySelector<HTMLElement>('.kw-welcome[data-language="es"]');
      if (!bubble) throw new Error('welcome missing');
      Object.assign(bubble, { setPointerCapture: vi.fn() });
      return { ...mounted, bubble };
    }

    it('scrolls the carousel by the drag distance past the slop, with snapping off until release', () => {
      const { track, bubble } = pressWelcome();
      track.scrollLeft = 50;
      bubble.dispatchEvent(pointerEvent('pointerdown', 300, 'touch'));
      bubble.dispatchEvent(pointerEvent('pointermove', 260, 'touch'));
      expect(track.scrollLeft).toBe(90);
      expect(track.classList.contains('dragging')).toBe(true);
      bubble.dispatchEvent(pointerEvent('pointerup', 260, 'touch'));
      expect(track.classList.contains('dragging')).toBe(false);
      expect(track.scrollLeft).toBe(90);
    });

    it('does not scroll while the finger stays within the slop', () => {
      const { track, bubble } = pressWelcome();
      track.scrollLeft = 50;
      bubble.dispatchEvent(pointerEvent('pointerdown', 300, 'touch'));
      bubble.dispatchEvent(pointerEvent('pointermove', 300 - TAP_SLOP_PX, 'touch'));
      expect(track.scrollLeft).toBe(50);
      expect(track.classList.contains('dragging')).toBe(false);
    });

    it('does not tell the welcome or hop on the click that follows a swipe', () => {
      const { bubble, onWelcome } = pressWelcome();
      bubble.dispatchEvent(pointerEvent('pointerdown', 300, 'mouse'));
      bubble.dispatchEvent(pointerEvent('pointermove', 200, 'mouse'));
      bubble.dispatchEvent(pointerEvent('pointerup', 200, 'mouse'));
      bubble.click();
      expect(onWelcome).not.toHaveBeenCalled();
      expect(bubble.classList.contains('kw-welcome--hop')).toBe(false);
    });

    it('still tells the welcome on a tap, also after an earlier swipe', () => {
      const { bubble, onWelcome } = pressWelcome();
      bubble.dispatchEvent(pointerEvent('pointerdown', 300, 'touch'));
      bubble.dispatchEvent(pointerEvent('pointermove', 200, 'touch'));
      bubble.dispatchEvent(pointerEvent('pointerup', 200, 'touch'));
      bubble.dispatchEvent(pointerEvent('pointerdown', 100, 'touch'));
      bubble.dispatchEvent(pointerEvent('pointerup', 103, 'touch'));
      bubble.click();
      expect(onWelcome).toHaveBeenCalledExactlyOnceWith('es');
      expect(bubble.classList.contains('kw-welcome--hop')).toBe(true);
    });

    it('stops dragging when the browser cancels the pointer', () => {
      const { track, bubble } = pressWelcome();
      bubble.dispatchEvent(pointerEvent('pointerdown', 300, 'touch'));
      bubble.dispatchEvent(pointerEvent('pointermove', 200, 'touch'));
      bubble.dispatchEvent(pointerEvent('pointercancel', 200, 'touch'));
      expect(track.classList.contains('dragging')).toBe(false);
      const scrollAfterCancel = track.scrollLeft;
      bubble.dispatchEvent(pointerEvent('pointermove', 100, 'touch'));
      expect(track.scrollLeft).toBe(scrollAfterCancel);
    });
  });
});
