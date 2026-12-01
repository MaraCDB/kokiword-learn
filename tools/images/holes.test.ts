import { describe, expect, it } from 'vitest';
import { enclosedHoles, growThroughSmoothShade } from './holes';

function makeImage(width: number, height: number, transparentRects: [number, number, number, number][]): Uint8Array {
  const rgba = new Uint8Array(width * height * 4).fill(255);
  for (const [left, top, rectWidth, rectHeight] of transparentRects) {
    for (let y = top; y < top + rectHeight; y++) {
      for (let x = left; x < left + rectWidth; x++) rgba[(y * width + x) * 4 + 3] = 0;
    }
  }
  return rgba;
}

describe('enclosedHoles', () => {
  it('returns only the holes not touching the border, ordered from the top', () => {
    const rgba = makeImage(20, 20, [
      [3, 12, 5, 4],
      [10, 3, 4, 3],
      [0, 8, 3, 3],
    ]);
    expect(enclosedHoles(rgba, 20, 20)).toEqual([
      { left: 10, top: 3, width: 4, height: 3 },
      { left: 3, top: 12, width: 5, height: 4 },
    ]);
  });

  it('returns nothing for a fully opaque image', () => {
    expect(enclosedHoles(makeImage(8, 8, []), 8, 8)).toEqual([]);
  });
});

describe('growThroughSmoothShade', () => {
  const limits = { minChannel: 150, maxChroma: 16, maxStep: 4 };

  function makeRow(grays: number[]): Uint8Array {
    const rgba = new Uint8Array(grays.length * 4).fill(255);
    grays.forEach((gray, pixel) => rgba.fill(gray, pixel * 4, pixel * 4 + 3));
    return rgba;
  }

  it('extends the mask along a smooth gradient and stops at a sharp edge', () => {
    const rgba = makeRow([240, 236, 232, 228, 224, 150, 148]);
    const reached = Uint8Array.from([1, 0, 0, 0, 0, 0, 0]);
    growThroughSmoothShade(reached, rgba, 7, 1, limits);
    expect(Array.from(reached)).toEqual([1, 1, 1, 1, 1, 0, 0]);
  });

  it('does not enter pixels that are too dark or too colourful', () => {
    const rgba = makeRow([200, 198, 196]);
    rgba[2 * 4] = 220;
    const reachedTooColourful = Uint8Array.from([1, 0, 0]);
    growThroughSmoothShade(reachedTooColourful, rgba, 3, 1, limits);
    expect(Array.from(reachedTooColourful)).toEqual([1, 1, 0]);

    const reachedTooDark = Uint8Array.from([1, 0, 0]);
    growThroughSmoothShade(reachedTooDark, makeRow([152, 150, 148]), 3, 1, limits);
    expect(Array.from(reachedTooDark)).toEqual([1, 1, 0]);
  });
});
