import { describe, expect, it } from 'vitest';
import { enclosedHoles } from './holes';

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
