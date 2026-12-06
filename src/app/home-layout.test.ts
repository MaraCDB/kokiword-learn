import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(import.meta.dirname, 'home.css'), 'utf8');

describe('home carousel layout', () => {
  it('sizes each slot against the home width, not the padded track content box', () => {
    const slotRule = css.match(/\.kw-slot\s*\{[^}]*\}/)?.[0] ?? '';
    expect(slotRule).toMatch(/flex:\s*0 0 38cqw/);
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
