import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QUIZ_ASSETS } from '../quiz/quiz-suitcase';
import { SUITCASES } from '../suitcases';
import { SETTLE_MS, SLOT_WIDTH_RATIO, TAP_SLOP_PX, carouselStyle, createHome } from './home';

const HOME_CSS = readFileSync(join(import.meta.dirname, 'home.css'), 'utf8');

function pointerEvent(type: string, clientX: number, pointerType: string, pointerId = 1): MouseEvent {
  return Object.assign(new MouseEvent(type, { clientX, bubbles: true }), { pointerType, pointerId });
}

function touchEvent(type: string, clientX: number): Event {
  const point = { clientX };
  return Object.assign(new Event(type, { bubbles: true }), { touches: [point], changedTouches: [point] });
}

function mountHome() {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'Date'],
  });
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
  const dots = [...home.element.querySelectorAll<HTMLElement>('.kw-dots i')];
  if (!track) throw new Error('track missing');
  Object.defineProperty(track, 'clientWidth', { value: 1000 });
  Object.assign(track, { setPointerCapture: vi.fn() });
  const pressTrack = (clientX: number, pointerId = 1) => track.dispatchEvent(pointerEvent('pointerdown', clientX, 'touch', pointerId));
  const moveTrack = (clientX: number, pointerId = 1) => track.dispatchEvent(pointerEvent('pointermove', clientX, 'touch', pointerId));
  const releaseTrack = (clientX: number, pointerId = 1) => track.dispatchEvent(pointerEvent('pointerup', clientX, 'touch', pointerId));
  const cancelTrack = (pointerId = 1) => track.dispatchEvent(pointerEvent('pointercancel', 0, 'touch', pointerId));
  const dragTrack = (from: number, to: number, pointerType: string) => {
    track.dispatchEvent(pointerEvent('pointerdown', from, pointerType));
    track.dispatchEvent(pointerEvent('pointermove', to, pointerType));
    track.dispatchEvent(pointerEvent('pointerup', to, pointerType));
  };
  const tapCase = (index: number) => {
    cases[index].dispatchEvent(pointerEvent('pointerdown', 500, 'touch'));
    track.dispatchEvent(pointerEvent('pointerup', 500, 'touch'));
  };
  const offsetOf = (index: number) => Number(cases[index].parentElement?.style.getPropertyValue('--offset'));
  const centredIndex = () => dots.findIndex((dot) => dot.classList.contains('on'));
  const settle = () => vi.advanceTimersByTime(SETTLE_MS + 50);
  const centreOn = (index: number) => {
    tapCase(index);
    settle();
  };
  return {
    home,
    track,
    cases,
    dots,
    onOpen,
    onFirstTap,
    onWelcome,
    pressTrack,
    moveTrack,
    releaseTrack,
    cancelTrack,
    dragTrack,
    tapCase,
    offsetOf,
    centredIndex,
    settle,
    centreOn,
  };
}

afterEach(() => {
  vi.useRealTimers();
});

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
    const { onOpen, tapCase, centreOn } = mountHome();
    centreOn(4);
    tapCase(4);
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
    const { cases, track, onOpen, offsetOf, settle } = mountHome();
    cases[0].dispatchEvent(pointerEvent('pointerdown', 100, 'touch'));
    track.dispatchEvent(pointerEvent('pointerup', 130, 'touch'));
    settle();
    expect(onOpen).not.toHaveBeenCalled();
    expect(offsetOf(0)).toBe(0);
    expect(offsetOf(1)).toBe(1);
  });

  it('brings a side suitcase to the centre without opening it', () => {
    const { track, cases, onOpen, centredIndex, settle } = mountHome();
    cases[1].dispatchEvent(pointerEvent('pointerdown', 900, 'touch'));
    track.dispatchEvent(pointerEvent('pointerup', 901, 'touch'));
    settle();
    expect(onOpen).not.toHaveBeenCalled();
    expect(centredIndex()).toBe(1);
  });

  it('opens the second suitcase once it is the centred one', () => {
    const { onOpen, tapCase, centreOn } = mountHome();
    centreOn(1);
    tapCase(1);
    expect(onOpen).toHaveBeenCalledExactlyOnceWith('teatro');
  });

  it('ignores a press that did not start on a suitcase', () => {
    const { onOpen, pressTrack, releaseTrack, offsetOf, centredIndex, settle } = mountHome();
    pressTrack(100);
    releaseTrack(100);
    settle();
    expect(onOpen).not.toHaveBeenCalled();
    expect(centredIndex()).toBe(0);
    expect(offsetOf(1)).toBe(1);
  });

  it.each(['mouse', 'touch'])('drags the carousel with a %s', (pointerType) => {
    const { track, cases, offsetOf, centredIndex, settle } = mountHome();
    cases[0].dispatchEvent(pointerEvent('pointerdown', 500, pointerType));
    expect(track.classList.contains('dragging')).toBe(true);
    track.dispatchEvent(pointerEvent('pointermove', 310, pointerType));
    expect(offsetOf(0)).toBeCloseTo(-0.5);
    track.dispatchEvent(pointerEvent('pointerup', 310, pointerType));
    expect(track.classList.contains('dragging')).toBe(false);
    settle();
    expect(centredIndex()).toBe(1);
    expect(offsetOf(1)).toBe(0);
  });

  it('starts on the Parco with the quiz on its left', () => {
    const { centredIndex, offsetOf } = mountHome();
    expect(centredIndex()).toBe(0);
    expect(offsetOf(4)).toBe(-1);
    expect(offsetOf(1)).toBe(1);
  });

  it('shrinks and fades the suitcases away from the centre', () => {
    const { cases } = mountHome();
    const side = carouselStyle(SLOT_WIDTH_RATIO, 1);
    expect(cases[0].style.transform).toBe('scale(1)');
    expect(cases[0].style.opacity).toBe('1');
    expect(cases[1].style.transform).toBe(`scale(${side.scale})`);
    expect(cases[1].style.opacity).toBe(String(side.opacity));
    expect(cases[4].style.transform).toBe(cases[1].style.transform);
  });

  it('reaches the quiz by dragging right from the Parco', () => {
    const { dragTrack, centredIndex, settle } = mountHome();
    dragTrack(500, 880, 'touch');
    settle();
    expect(centredIndex()).toBe(4);
  });

  it('reaches the Parco by dragging left from the quiz', () => {
    const { dragTrack, centredIndex, centreOn, settle } = mountHome();
    centreOn(4);
    dragTrack(880, 500, 'touch');
    settle();
    expect(centredIndex()).toBe(0);
  });

  it('brings a side suitcase to the centre the short way round', () => {
    const { tapCase, offsetOf, centredIndex, settle } = mountHome();
    tapCase(4);
    vi.advanceTimersByTime(SETTLE_MS / 2);
    expect(offsetOf(0)).toBeGreaterThan(0);
    expect(offsetOf(0)).toBeLessThan(1);
    settle();
    expect(centredIndex()).toBe(4);
    expect(offsetOf(0)).toBe(1);
  });

  it('stops the settling animation when a new press lands on the carousel', () => {
    const { tapCase, pressTrack, offsetOf, settle } = mountHome();
    tapCase(1);
    vi.advanceTimersByTime(SETTLE_MS / 2);
    pressTrack(500);
    const offsetWhenPressed = offsetOf(0);
    vi.advanceTimersByTime(SETTLE_MS);
    expect(offsetOf(0)).toBe(offsetWhenPressed);
    settle();
  });

  it('follows the finger by the dragged fraction of a suitcase', () => {
    const { pressTrack, moveTrack, offsetOf } = mountHome();
    pressTrack(500);
    moveTrack(310);
    expect(offsetOf(0)).toBeCloseTo(-0.5);
  });

  it('ignores a second finger while the first is down', () => {
    const { pressTrack, moveTrack, releaseTrack, offsetOf } = mountHome();
    pressTrack(500, 1);
    pressTrack(100, 2);
    moveTrack(310, 1);
    moveTrack(900, 2);
    releaseTrack(900, 2);
    expect(offsetOf(0)).toBeCloseTo(-0.5);
  });

  it('opens the centred suitcase on a tap right after a jittery tap on empty track', () => {
    const { onOpen, pressTrack, moveTrack, releaseTrack, tapCase, offsetOf } = mountHome();
    pressTrack(500);
    moveTrack(497);
    releaseTrack(497);
    expect(offsetOf(0)).toBe(0);
    tapCase(0);
    expect(onOpen).toHaveBeenCalledExactlyOnceWith('parco');
  });

  it('settles on a whole suitcase when the browser cancels the pointer mid-drag', () => {
    const { pressTrack, moveTrack, cancelTrack, track, offsetOf, settle } = mountHome();
    pressTrack(500);
    moveTrack(310);
    cancelTrack();
    settle();
    expect(Number.isInteger(offsetOf(0))).toBe(true);
    expect(track.classList.contains('dragging')).toBe(false);
  });

  it('marks the dot of the suitcase nearest to the centre as the carousel moves', () => {
    const { dots, pressTrack, moveTrack, releaseTrack, settle, centreOn } = mountHome();
    expect(dots.map((dot) => dot.classList.contains('on'))).toEqual([true, false, false, false, false]);
    pressTrack(500);
    moveTrack(300);
    expect(dots.map((dot) => dot.classList.contains('on'))).toEqual([false, true, false, false, false]);
    releaseTrack(300);
    settle();
    centreOn(2);
    expect(dots.map((dot) => dot.classList.contains('on'))).toEqual([false, false, true, false, false]);
  });

  it('keeps the centred suitcase across a resize', () => {
    const { centreOn, centredIndex } = mountHome();
    centreOn(2);
    window.dispatchEvent(new Event('resize'));
    expect(centredIndex()).toBe(2);
  });

  it('opens the suitcase on a click without a pointer and ignores a pointer click', () => {
    const { cases, onOpen } = mountHome();
    cases[1].dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    expect(onOpen).not.toHaveBeenCalled();
    cases[1].click();
    expect(onOpen).toHaveBeenCalledExactlyOnceWith('teatro');
  });

  it('hides and shows the home and keeps the centred suitcase', () => {
    const { home, centreOn, centredIndex } = mountHome();
    centreOn(3);
    home.hide();
    expect(home.element.hidden).toBe(true);
    home.show();
    expect(home.element.hidden).toBe(false);
    expect(centredIndex()).toBe(3);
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

    it('drags the carousel by the drag distance past the slop', () => {
      const { track, bubble, offsetOf, centredIndex, settle } = pressWelcome();
      bubble.dispatchEvent(pointerEvent('pointerdown', 500, 'touch'));
      bubble.dispatchEvent(pointerEvent('pointermove', 310, 'touch'));
      expect(offsetOf(0)).toBeCloseTo(-0.5);
      expect(track.classList.contains('dragging')).toBe(true);
      bubble.dispatchEvent(pointerEvent('pointerup', 310, 'touch'));
      settle();
      expect(track.classList.contains('dragging')).toBe(false);
      expect(Number.isInteger(offsetOf(0))).toBe(true);
      expect(centredIndex()).toBe(1);
    });

    it('ignores a finger on a welcome while a finger is down on the track', () => {
      const { bubble, pressTrack, moveTrack, offsetOf } = pressWelcome();
      pressTrack(500, 1);
      moveTrack(310, 1);
      bubble.dispatchEvent(pointerEvent('pointerdown', 100, 'touch', 2));
      bubble.dispatchEvent(pointerEvent('pointermove', 900, 'touch', 2));
      bubble.dispatchEvent(pointerEvent('pointerup', 900, 'touch', 2));
      expect(offsetOf(0)).toBeCloseTo(-0.5);
      moveTrack(120, 1);
      expect(offsetOf(0)).toBeCloseTo(-1);
    });

    it('ignores a finger on the track while a finger is down on a welcome', () => {
      const { bubble, pressTrack, moveTrack, releaseTrack, offsetOf } = pressWelcome();
      bubble.dispatchEvent(pointerEvent('pointerdown', 500, 'touch', 1));
      bubble.dispatchEvent(pointerEvent('pointermove', 310, 'touch', 1));
      pressTrack(100, 2);
      moveTrack(900, 2);
      releaseTrack(900, 2);
      expect(offsetOf(0)).toBeCloseTo(-0.5);
      bubble.dispatchEvent(pointerEvent('pointermove', 120, 'touch', 1));
      expect(offsetOf(0)).toBeCloseTo(-1);
    });

    it('does not drag while the finger stays within the slop', () => {
      const { track, bubble, offsetOf } = pressWelcome();
      bubble.dispatchEvent(pointerEvent('pointerdown', 300, 'touch'));
      bubble.dispatchEvent(pointerEvent('pointermove', 300 - TAP_SLOP_PX, 'touch'));
      expect(offsetOf(0)).toBe(0);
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
      const { track, bubble, offsetOf, settle } = pressWelcome();
      bubble.dispatchEvent(pointerEvent('pointerdown', 300, 'touch'));
      bubble.dispatchEvent(pointerEvent('pointermove', 200, 'touch'));
      bubble.dispatchEvent(pointerEvent('pointercancel', 200, 'touch'));
      expect(track.classList.contains('dragging')).toBe(false);
      settle();
      const offsetAfterCancel = offsetOf(0);
      expect(Number.isInteger(offsetAfterCancel)).toBe(true);
      bubble.dispatchEvent(pointerEvent('pointermove', 100, 'touch'));
      expect(offsetOf(0)).toBe(offsetAfterCancel);
    });
  });

  describe('momentum', () => {
    it('glides on past the nearest suitcase after a fast flick', () => {
      const { pressTrack, moveTrack, releaseTrack, settle, centredIndex } = mountHome();
      pressTrack(500);
      vi.advanceTimersByTime(16);
      moveTrack(460);
      vi.advanceTimersByTime(16);
      moveTrack(420);
      releaseTrack(420);
      settle();
      expect(centredIndex()).toBe(2);
    });

    it('glides at most three suitcases on a very hard flick', () => {
      const { pressTrack, moveTrack, releaseTrack, settle, centredIndex } = mountHome();
      pressTrack(900);
      vi.advanceTimersByTime(16);
      moveTrack(700);
      vi.advanceTimersByTime(1);
      moveTrack(500);
      releaseTrack(500);
      settle();
      expect(centredIndex()).toBe(4);
    });

    it('rests on the nearest suitcase when the finger stopped before release', () => {
      const { pressTrack, moveTrack, releaseTrack, settle, centredIndex } = mountHome();
      pressTrack(500);
      vi.advanceTimersByTime(200);
      moveTrack(348);
      vi.advanceTimersByTime(200);
      releaseTrack(348);
      settle();
      expect(centredIndex()).toBe(0);
    });

    it('rests on the nearest suitcase when the last two samples share the same instant', () => {
      const { pressTrack, moveTrack, releaseTrack, settle, centredIndex } = mountHome();
      pressTrack(500);
      moveTrack(380);
      moveTrack(340);
      releaseTrack(340);
      settle();
      expect(centredIndex()).toBe(0);
    });

    it('stops a moving carousel on a tap without opening a suitcase', () => {
      const { tapCase, centredIndex, settle, onOpen, offsetOf } = mountHome();
      tapCase(1);
      vi.advanceTimersByTime(100);
      tapCase(centredIndex());
      settle();
      expect(onOpen).not.toHaveBeenCalled();
      expect(Number.isInteger(offsetOf(0))).toBe(true);
    });

    it('lands on a whole suitcase when hidden mid-glide', () => {
      const { home, tapCase, centredIndex, offsetOf } = mountHome();
      tapCase(2);
      vi.advanceTimersByTime(100);
      home.hide();
      home.show();
      expect(centredIndex()).toBe(2);
      expect(offsetOf(2)).toBe(0);
    });

    it('lands on the wrapped target when hidden mid-glide past the end of the ring', () => {
      const { home, tapCase, centredIndex, offsetOf } = mountHome();
      tapCase(4);
      vi.advanceTimersByTime(100);
      home.hide();
      expect(centredIndex()).toBe(4);
      expect(offsetOf(4)).toBe(0);
    });

    it('does not move the carousel after it is hidden mid-glide', () => {
      const { home, tapCase, settle, offsetOf } = mountHome();
      tapCase(2);
      vi.advanceTimersByTime(100);
      home.hide();
      const offsetWhileHidden = offsetOf(0);
      vi.advanceTimersByTime(SETTLE_MS / 2);
      expect(offsetOf(0)).toBe(offsetWhileHidden);
      settle();
      expect(offsetOf(0)).toBe(offsetWhileHidden);
    });
  });
});
