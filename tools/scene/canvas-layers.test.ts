import { describe, expect, it } from 'vitest';
import windows from '../../src/scene/windows.json' with { type: 'json' };
import {
  ANIMAL_HEIGHT,
  BACK_ANIMAL_HEIGHT,
  BACK_PAW_LINE,
  PAW_LINE,
  animalPosition,
  animalRowAt,
  cutOutAnimalFile,
  layerFileName,
  overscanBox,
  rowLayoutFor,
} from './canvas-layers';

describe('overscanBox', () => {
  it('scales the window around its centre to whole pixels', () => {
    expect(overscanBox({ left: 100, top: 50, width: 200, height: 100 }, 1.1)).toEqual({
      left: 90,
      top: 45,
      width: 220,
      height: 110,
    });
  });

  it('keeps the window as it is with factor 1', () => {
    const window = { left: 111, top: 573, width: 814, height: 110 };
    expect(overscanBox(window, 1)).toEqual(window);
  });
});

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

  it('makes back animals about 88% of the front size with paws higher on the base', () => {
    expect(BACK_ANIMAL_HEIGHT).toBe(136);
    expect(BACK_ANIMAL_HEIGHT / ANIMAL_HEIGHT).toBeCloseTo(0.88, 2);
    expect(BACK_PAW_LINE).toBeGreaterThanOrEqual(windows.base.top + windows.base.height * 0.4);
    expect(BACK_PAW_LINE).toBeLessThanOrEqual(windows.base.top + windows.base.height * 0.45);
    expect(BACK_PAW_LINE).toBeLessThan(PAW_LINE);
  });

  it('keeps the slot of a back animal and puts its paws on the back paw line', () => {
    expect(animalPosition(1, 100, 'back')).toEqual({
      left: animalPosition(1, 100).left,
      top: BACK_PAW_LINE - BACK_ANIMAL_HEIGHT,
    });
  });

  it('defaults to the park base and the park slot count', () => {
    expect(animalPosition(2, 100)).toEqual(animalPosition(2, 100, 'front', windows.base, 5));
    expect(animalPosition(3, 80, 'back')).toEqual(animalPosition(3, 80, 'back', windows.base, 5));
  });

  it('places animals on another base', () => {
    const base = { left: 100, top: 500, width: 500, height: 200 };
    expect(animalPosition(0, 60, 'front', base, 5)).toEqual({ left: 120, top: 670 - ANIMAL_HEIGHT });
    expect(animalPosition(1, 60, 'back', base, 5)).toEqual({ left: 220, top: 584 - BACK_ANIMAL_HEIGHT });
  });
});

describe('rowLayoutFor', () => {
  it('gives the park rows on the park base', () => {
    expect(rowLayoutFor(windows.base)).toEqual({
      front: { height: ANIMAL_HEIGHT, pawLine: PAW_LINE },
      back: { height: BACK_ANIMAL_HEIGHT, pawLine: BACK_PAW_LINE },
    });
  });

  it('puts the paw lines at 85% and 42% of another base', () => {
    expect(rowLayoutFor({ left: 100, top: 500, width: 500, height: 200 })).toEqual({
      front: { height: ANIMAL_HEIGHT, pawLine: 670 },
      back: { height: BACK_ANIMAL_HEIGHT, pawLine: 584 },
    });
  });
});

describe('animalRowAt', () => {
  it('alternates front and back along the row, starting in front', () => {
    expect([0, 1, 2, 3, 4].map(animalRowAt)).toEqual(['front', 'back', 'front', 'back', 'front']);
  });
});

describe('layerFileName', () => {
  it('pads the 1-based position to two digits', () => {
    expect(layerFileName(4, 'sole')).toBe('04_sole.png');
    expect(layerFileName(16, 'erba')).toBe('16_erba.png');
  });
});

describe('cutOutAnimalFile', () => {
  it('finds a forest animal among the forest cut-outs', () => {
    expect(cutOutAnimalFile('owl')).toMatch(/bosco[\\/]ritagli[\\/]gufo\.png$/);
  });

  it('finds a sea animal among the sea cut-outs', () => {
    expect(cutOutAnimalFile('starfish')).toMatch(/mare[\\/]ritagli[\\/]stella\.png$/);
  });
});
