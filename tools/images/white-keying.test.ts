import { describe, expect, it } from 'vitest';
import { keepLargestRegion, keyWhite, whiteEdgeAlpha } from './white-keying';

type Rgb = [number, number, number];

const WHITE: Rgb = [255, 255, 255];
const OUTLINE: Rgb = [60, 60, 60];

function imageFrom(rows: Rgb[][]): { rgba: Uint8Array; width: number; height: number } {
  const height = rows.length;
  const width = rows[0].length;
  const rgba = new Uint8Array(width * height * 4);
  rows.flat().forEach((colour, pixel) => rgba.set([...colour, 255], pixel * 4));
  return { rgba, width, height };
}

const alphaAt = (image: { rgba: Uint8Array; width: number }, x: number, y: number) =>
  image.rgba[(y * image.width + x) * 4 + 3];

function ringImage(size: number, inside: Rgb): { rgba: Uint8Array; width: number; height: number } {
  const rows = Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x): Rgb => {
      const ring = Math.max(Math.abs(x - (size - 1) / 2), Math.abs(y - (size - 1) / 2));
      if (ring > 3.5) return WHITE;
      if (ring > 2.5) return OUTLINE;
      return inside;
    }),
  );
  return imageFrom(rows);
}

describe('whiteEdgeAlpha', () => {
  it('is transparent on white and near white', () => {
    expect(whiteEdgeAlpha(255, 255, 255)).toBe(0);
    expect(whiteEdgeAlpha(240, 236, 238)).toBe(0);
  });

  it('is opaque on dark or saturated pixels', () => {
    expect(whiteEdgeAlpha(60, 60, 60)).toBe(255);
    expect(whiteEdgeAlpha(230, 90, 90)).toBe(255);
  });

  it('is partial on antialiased pixels', () => {
    const alpha = whiteEdgeAlpha(190, 190, 190);
    expect(alpha).toBeGreaterThan(0);
    expect(alpha).toBeLessThan(255);
  });
});

describe('keyWhite', () => {
  it('clears the white background, including slightly noisy white', () => {
    const image = ringImage(12, [120, 200, 120]);
    image.rgba.set([250, 247, 252, 255], 0);
    keyWhite(image.rgba, image.width, image.height);
    expect(alphaAt(image, 0, 0)).toBe(0);
    expect(alphaAt(image, 11, 11)).toBe(0);
    expect(alphaAt(image, 1, 6)).toBe(0);
  });

  it('keeps the outline and the fill opaque', () => {
    const image = ringImage(12, [120, 200, 120]);
    keyWhite(image.rgba, image.width, image.height);
    expect(alphaAt(image, 2, 6)).toBe(255);
    expect(alphaAt(image, 3, 6)).toBe(255);
    expect(alphaAt(image, 6, 6)).toBe(255);
  });

  it('keeps white areas enclosed by an outline opaque, right next to a thin outline too', () => {
    const image = ringImage(12, WHITE);
    keyWhite(image.rgba, image.width, image.height);
    expect(alphaAt(image, 3, 6)).toBe(255);
    expect(alphaAt(image, 5, 5)).toBe(255);
    expect(Array.from(image.rgba.slice((5 * 12 + 5) * 4, (5 * 12 + 5) * 4 + 3))).toEqual(WHITE);
  });

  it('clears white areas enclosed by an outline when asked to, keeping the outline', () => {
    const image = ringImage(12, WHITE);
    keyWhite(image.rgba, image.width, image.height, true);
    expect(alphaAt(image, 5, 5)).toBe(0);
    expect(alphaAt(image, 4, 6)).toBe(0);
    expect(alphaAt(image, 2, 6)).toBe(255);
  });

  it('gives an antialiased edge pixel partial alpha and removes the white from its colour', () => {
    const image = imageFrom([[WHITE, [200, 200, 200], OUTLINE, OUTLINE, OUTLINE]]);
    keyWhite(image.rgba, image.width, image.height);
    expect(image.rgba[7]).toBeGreaterThan(0);
    expect(image.rgba[7]).toBeLessThan(255);
    expect(image.rgba[4]).toBeLessThan(200);
  });

  it('keeps pixels beyond the edge band opaque even when they are light', () => {
    const image = imageFrom([[WHITE, OUTLINE, OUTLINE, [220, 220, 220], OUTLINE]]);
    keyWhite(image.rgba, image.width, image.height);
    expect(alphaAt(image, 3, 0)).toBe(255);
  });
});

describe('keepLargestRegion', () => {
  it('clears the visible pixels that are not connected to the largest region', () => {
    const image = imageFrom([[OUTLINE, OUTLINE, OUTLINE, WHITE, OUTLINE]]);
    image.rgba[3 * 4 + 3] = 0;
    keepLargestRegion(image.rgba, image.width, image.height);
    expect([0, 1, 2, 3, 4].map((x) => alphaAt(image, x, 0))).toEqual([255, 255, 255, 0, 0]);
  });

  it('leaves a single region untouched', () => {
    const image = imageFrom([[OUTLINE, OUTLINE]]);
    keepLargestRegion(image.rgba, image.width, image.height);
    expect([alphaAt(image, 0, 0), alphaAt(image, 1, 0)]).toEqual([255, 255]);
  });
});
