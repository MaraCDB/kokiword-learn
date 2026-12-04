import { describe, expect, it } from 'vitest';
import type { NumberId } from '../content/numbers';
import { numberGeometry } from './number-geometry';
import { BACK_FEET, FRONT_FEET, rowLayout } from './row-layout';

const base = { left: 111, top: 573, width: 814, height: 110 };

describe('rowLayout', () => {
  it('sorts by value and alternates front and back rows', () => {
    const slots = rowLayout(['n5', 'n2', 'n9'], base);
    expect([...slots.keys()]).toEqual(['n2', 'n5', 'n9']);
    expect([...slots.values()].map((slot) => slot.row)).toEqual(['front', 'back', 'front']);
  });

  it('puts feet on the row baseline and scales the back row', () => {
    const slots = rowLayout(['n5', 'n2', 'n9'], base);
    const front = slots.get('n2')!.box;
    const back = slots.get('n5')!.box;
    expect(front.top + front.height).toBeCloseTo(FRONT_FEET, 6);
    expect(back.top + back.height).toBeCloseTo(BACK_FEET, 6);
    expect(back.width).toBeCloseTo(numberGeometry(5).width * 58 * 0.88, 6);
  });

  it('spreads n6 to n10 inside the window with equal non-negative gaps', () => {
    const ids: NumberId[] = ['n6', 'n7', 'n8', 'n9', 'n10'];
    const boxes = [...rowLayout(ids, base).values()].map((slot) => slot.box);
    const gaps = boxes.slice(1).map((box, index) => box.left - (boxes[index].left + boxes[index].width));
    expect(boxes[0].left).toBeGreaterThanOrEqual(111);
    expect(boxes[0].left).toBeCloseTo(139.8, 1);
    const last = boxes[boxes.length - 1];
    expect(last.left + last.width).toBeLessThanOrEqual(925);
    gaps.forEach((gap) => {
      expect(gap).toBeGreaterThanOrEqual(0);
      expect(gap).toBeCloseTo(gaps[0], 6);
    });
    expect(gaps[0]).toBeCloseTo(18.8, 1);
  });

  it('centres a single number in the window', () => {
    const box = rowLayout(['n3'], base).get('n3')!.box;
    expect(box.left + box.width / 2).toBeCloseTo(518, 6);
  });
});
