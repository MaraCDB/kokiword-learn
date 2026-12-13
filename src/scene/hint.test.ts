import { describe, expect, it } from 'vitest';
import { hintPlacement } from './hint';

describe('hintPlacement', () => {
  it('puts the fingertip on the centre of the still pose', () => {
    const box = { left: 100, top: 200, width: 256, height: 256 };
    const crop = { crop: { width: 256, height: 256 }, still: { left: 28, top: 28, width: 200, height: 200 } };
    const placement = hintPlacement(box, crop);
    expect(placement.width).toBeCloseTo(28.125, 6);
    expect(placement.left).toBeCloseTo(36.40625, 6);
    expect(placement.top).toBeCloseTo(38.515625, 6);
  });
});
