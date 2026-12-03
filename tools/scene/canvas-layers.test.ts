import { describe, expect, it } from 'vitest';
import windows from '../../src/scene/windows.json' with { type: 'json' };
import { ANIMAL_HEIGHT, PAW_LINE, animalPosition } from './canvas-layers';

describe('animalPosition', () => {
  it('sizes animals to 15% of the canvas with paws at 85% of the base height', () => {
    expect(ANIMAL_HEIGHT).toBe(154);
    expect(PAW_LINE).toBe(Math.round(windows.base.top + windows.base.height * 0.85));
  });

  it('centres each animal in its even slot across the base', () => {
    const slotWidth = windows.base.width / 5;
    expect(animalPosition(0, 100)).toEqual({
      left: Math.round(windows.base.left + slotWidth / 2 - 50),
      top: PAW_LINE - ANIMAL_HEIGHT,
    });
    expect(animalPosition(4, 120).left).toBe(Math.round(windows.base.left + slotWidth * 4.5 - 60));
  });
});
