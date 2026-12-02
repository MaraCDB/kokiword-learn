import { describe, expect, it } from 'vitest';
import { labelAnchor, labelCenterX } from './label';

describe('labelAnchor', () => {
  it('anchors under the centre and bottom of the still pose', () => {
    const box = { left: 100, top: 200, width: 50, height: 100 };
    const crop = { crop: { width: 200, height: 400 }, still: { left: 40, top: 20, width: 100, height: 340 } };
    expect(labelAnchor(box, crop, 5)).toEqual({ x: 100 + (90 / 200) * 50, y: 200 + (360 / 400) * 100 + 5 });
  });
});

describe('labelCenterX', () => {
  it('keeps the anchor when the label fits', () => {
    expect(labelCenterX(500, 100, 100, 900)).toBe(500);
  });

  it('moves the label inside the left edge', () => {
    expect(labelCenterX(120, 100, 100, 900)).toBe(150);
  });

  it('moves the label inside the right edge', () => {
    expect(labelCenterX(880, 100, 100, 900)).toBe(850);
  });
});
