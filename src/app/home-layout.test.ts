import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(import.meta.dirname, 'home.css'), 'utf8');

describe('home carousel layout', () => {
  it('sizes each slot against the home width, not the padded track content box', () => {
    const slotRule = css.match(/\.kw-slot\s*\{[^}]*\}/)?.[0] ?? '';
    expect(slotRule).toMatch(/width:\s*38cqw/);
  });

  it('places each slot on the ring through its offset, without scrolling', () => {
    const slotRule = css.match(/\.kw-slot\s*\{[^}]*\}/)?.[0] ?? '';
    const trackRule = css.match(/\.kw-track\s*\{[^}]*\}/)?.[0] ?? '';
    expect(slotRule).toMatch(/translateX\(calc\(var\(--offset/);
    expect(trackRule).toMatch(/touch-action:\s*none/);
    expect(trackRule).toMatch(/overflow:\s*hidden/);
    expect(css).not.toMatch(/scroll-snap/);
  });

  it('leaves suitcase size and opacity to the per-frame render, without a trailing transition', () => {
    const caseRule = css.match(/\.kw-case\s*\{[^}]*\}/)?.[0] ?? '';
    expect(caseRule).not.toBe('');
    expect(caseRule).not.toMatch(/transition/);
  });

  it('lets the welcome bubbles take taps above the carousel', () => {
    const bubbleRule = css.match(/\.kw-welcome\s*\{[^}]*\}/)?.[0] ?? '';
    const layerRule = css.match(/\.kw-welcomes\s*\{[^}]*\}/)?.[0] ?? '';
    expect(bubbleRule).toMatch(/pointer-events:\s*auto/);
    expect(layerRule).toMatch(/pointer-events:\s*none/);
    expect(layerRule).toMatch(/z-index:\s*1/);
  });

  it('keeps the browser from taking over a swipe that starts on a welcome bubble', () => {
    const bubbleRule = css.match(/\.kw-welcome\s*\{[^}]*\}/)?.[0] ?? '';
    expect(bubbleRule).toMatch(/touch-action:\s*none/);
  });
});
