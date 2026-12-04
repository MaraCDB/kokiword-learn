import { describe, expect, it } from 'vitest';
import { blendRgbaByMask, featheredBoxMask, unionMasks } from './compose-pose';

describe('featheredBoxMask', () => {
  const box = { left: 4, top: -100, right: 16, bottom: 10, feather: 4 };
  const mask = featheredBoxMask(20, 12, box);
  const at = (x: number, y: number) => mask[y * 20 + x];

  it('is 1 deep inside the box', () => {
    expect(at(10, 2)).toBe(1);
  });

  it('is 0 outside the box', () => {
    expect(at(1, 2)).toBe(0);
    expect(at(18, 2)).toBe(0);
    expect(at(10, 11)).toBe(0);
  });

  it('fades between 0 and 1 inside the feather zone', () => {
    expect(at(5, 2)).toBeGreaterThan(0);
    expect(at(5, 2)).toBeLessThan(1);
    expect(at(10, 8)).toBeGreaterThan(0);
    expect(at(10, 8)).toBeLessThan(1);
    expect(at(10, 7)).toBeGreaterThan(at(10, 9));
  });

  it('does not feather towards edges beyond the image', () => {
    expect(at(10, 0)).toBe(1);
  });
});

describe('unionMasks', () => {
  it('keeps the highest value per pixel', () => {
    const union = unionMasks([new Float32Array([0, 0.5, 1]), new Float32Array([0.25, 0.25, 0.75])]);
    expect(Array.from(union)).toEqual([0.25, 0.5, 1]);
  });
});

describe('blendRgbaByMask', () => {
  const still = new Uint8Array([200, 0, 0, 255, 200, 0, 0, 255, 200, 0, 0, 255, 0, 0, 0, 0]);
  const sing = new Uint8Array([0, 0, 100, 255, 0, 0, 100, 255, 0, 0, 100, 255, 0, 0, 100, 255]);
  const result = blendRgbaByMask(still, sing, new Float32Array([1, 0, 0.5, 0.5]));

  it('takes the sing pixel where the mask is 1', () => {
    expect(Array.from(result.slice(0, 4))).toEqual([0, 0, 100, 255]);
  });

  it('keeps the still pixel where the mask is 0', () => {
    expect(Array.from(result.slice(4, 8))).toEqual([200, 0, 0, 255]);
  });

  it('mixes both pixels in the feather zone', () => {
    expect(Array.from(result.slice(8, 12))).toEqual([100, 0, 50, 255]);
  });

  it('weights colour by alpha and fades alpha where the still pixel is transparent', () => {
    expect(Array.from(result.slice(12, 16))).toEqual([0, 0, 100, 128]);
  });
});
