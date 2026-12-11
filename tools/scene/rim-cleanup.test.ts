import { describe, expect, it } from 'vitest';
import type { RawImage } from '../images/sharp-io';
import { handLeftoversToWindow, type LeftoverRule } from './rim-cleanup';

const WIDTH = 8;
const HEIGHT = 4;
const SAND: [number, number, number] = [230, 210, 180];
const BLUE: [number, number, number] = [90, 140, 150];

function blankImage(): RawImage {
  return { rgba: new Uint8Array(WIDTH * HEIGHT * 4), width: WIDTH, height: HEIGHT };
}

function setPixel(image: RawImage, x: number, y: number, [red, green, blue]: [number, number, number], alpha = 255): void {
  image.rgba.set([red, green, blue, alpha], (y * WIDTH + x) * 4);
}

const alphaAt = (image: RawImage, x: number, y: number) => image.rgba[(y * WIDTH + x) * 4 + 3];
const isSand = (red: number, green: number, blue: number) => red - blue >= 22 && red >= green && green >= blue;
const wholeImage: LeftoverRule = { box: { left: 0, top: 0, width: WIDTH, height: HEIGHT }, isLeftover: isSand };

describe('handLeftoversToWindow', () => {
  it('moves leftovers touching the window, chain included, and counts them', () => {
    const suitcase = blankImage();
    const windowMask = blankImage();
    setPixel(windowMask, 0, 1, SAND);
    setPixel(suitcase, 1, 1, SAND);
    setPixel(suitcase, 2, 1, SAND);
    setPixel(suitcase, 3, 1, BLUE);

    const moved = handLeftoversToWindow(suitcase, windowMask, [wholeImage]);

    expect(moved).toBe(2);
    expect([1, 2].map((x) => alphaAt(suitcase, x, 1))).toEqual([0, 0]);
    expect([1, 2].map((x) => alphaAt(windowMask, x, 1))).toEqual([255, 255]);
    expect(alphaAt(suitcase, 3, 1)).toBe(255);
    expect(alphaAt(windowMask, 3, 1)).toBe(0);
  });

  it('leaves leftovers that do not reach the window, or lie outside the rule box', () => {
    const suitcase = blankImage();
    const windowMask = blankImage();
    setPixel(windowMask, 0, 0, SAND);
    setPixel(suitcase, 5, 3, SAND);
    setPixel(suitcase, 1, 0, SAND);

    const moved = handLeftoversToWindow(suitcase, windowMask, [
      { box: { left: 2, top: 0, width: 6, height: 4 }, isLeftover: isSand },
    ]);

    expect(moved).toBe(0);
    expect(alphaAt(suitcase, 5, 3)).toBe(255);
    expect(alphaAt(suitcase, 1, 0)).toBe(255);
  });
});
