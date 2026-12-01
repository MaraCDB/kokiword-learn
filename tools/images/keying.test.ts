import { describe, expect, it } from 'vitest';
import { alphaBounds, estimateBackground, expandBox, keyMagenta, magentaAlpha, unionBox } from './keying';

describe('magentaAlpha', () => {
  it('is transparent on magenta and near magenta', () => {
    expect(magentaAlpha(255, 0, 255)).toBe(0);
    expect(magentaAlpha(240, 10, 235)).toBe(0);
  });

  it('is opaque far from magenta', () => {
    expect(magentaAlpha(255, 255, 255)).toBe(255);
    expect(magentaAlpha(60, 40, 60)).toBe(255);
  });

  it('is partial halfway between the thresholds', () => {
    const alpha = magentaAlpha(155, 0, 255);
    expect(alpha).toBeGreaterThan(0);
    expect(alpha).toBeLessThan(255);
  });
});

describe('keyMagenta', () => {
  it('writes alpha and removes the background colour from semi-transparent pixels', () => {
    const rgba = new Uint8Array([180, 30, 200, 255, 255, 0, 255, 255, 10, 200, 10, 255]);
    keyMagenta(rgba);
    expect(rgba[3]).toBeGreaterThan(0);
    expect(rgba[3]).toBeLessThan(255);
    expect(rgba[0]).toBeLessThan(180);
    expect(rgba[2]).toBeLessThan(200);
    expect(rgba[7]).toBe(0);
    expect(Array.from(rgba.slice(8))).toEqual([10, 200, 10, 255]);
  });
});

describe('alphaBounds', () => {
  it('finds the opaque rectangle', () => {
    const width = 10;
    const rgba = new Uint8Array(width * 10 * 4);
    for (let y = 5; y < 7; y++) {
      for (let x = 4; x < 7; x++) rgba[(y * width + x) * 4 + 3] = 255;
    }
    expect(alphaBounds(rgba, width, 10)).toEqual({ left: 4, top: 5, width: 3, height: 2 });
  });

  it('returns null for an empty image', () => {
    expect(alphaBounds(new Uint8Array(10 * 10 * 4), 10, 10)).toBeNull();
  });
});

describe('unionBox', () => {
  it('contains both boxes', () => {
    expect(unionBox({ left: 2, top: 3, width: 4, height: 2 }, { left: 5, top: 1, width: 6, height: 3 })).toEqual({
      left: 2,
      top: 1,
      width: 9,
      height: 4,
    });
  });
});

describe('expandBox', () => {
  it('grows by the margin and clamps to the image', () => {
    expect(expandBox({ left: 3, top: 2, width: 4, height: 4 }, 8, 12, 20)).toEqual({ left: 0, top: 0, width: 12, height: 14 });
  });
});

describe('estimateBackground', () => {
  it('returns the median colour of the border ignoring a subject touching the edge', () => {
    const width = 6;
    const rgba = new Uint8Array(width * width * 4);
    for (let pixel = 0; pixel < width * width; pixel++) rgba.set([227, 26, 194, 255], pixel * 4);
    rgba.set([10, 10, 10, 255], 0);
    rgba.set([10, 10, 10, 255], 4);
    expect(estimateBackground(rgba, width, width)).toEqual([227, 26, 194]);
  });
});

describe('keyMagenta with an estimated background', () => {
  it('keys the background transparent and keeps an orange subject opaque', () => {
    const rgba = new Uint8Array([221, 35, 180, 255, 205, 115, 55, 255]);
    keyMagenta(rgba, [221, 35, 180]);
    expect(rgba[3]).toBe(0);
    expect(rgba[7]).toBe(255);
  });
});
