import { describe, expect, it } from 'vitest';
import { curtainMask, isCurtainPixel } from './curtain-keying';

describe('isCurtainPixel', () => {
  it('accepts the rose of the curtain, light and dark', () => {
    expect(isCurtainPixel(210, 139, 147)).toBe(true);
    expect(isCurtainPixel(227, 155, 159)).toBe(true);
  });

  it('rejects sky, floor, tree trunk and gold', () => {
    expect(isCurtainPixel(179, 224, 227)).toBe(false);
    expect(isCurtainPixel(248, 231, 205)).toBe(false);
    expect(isCurtainPixel(216, 181, 151)).toBe(false);
    expect(isCurtainPixel(233, 198, 132)).toBe(false);
  });
});

describe('curtainMask', () => {
  it('marks curtain pixels with 255 in three-channel and four-channel data', () => {
    expect(Array.from(curtainMask(new Uint8Array([210, 139, 147, 179, 224, 227]), 3))).toEqual([255, 0]);
    expect(Array.from(curtainMask(new Uint8Array([179, 224, 227, 255, 210, 139, 147, 255]), 4))).toEqual([0, 255]);
  });
});
