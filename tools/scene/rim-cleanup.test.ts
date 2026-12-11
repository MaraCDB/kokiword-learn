import { describe, expect, it } from 'vitest';
import type { RawImage } from '../images/sharp-io';
import { handLeftoversToWindow, removeRimLine, type LeftoverRule } from './rim-cleanup';

const WIDTH = 8;
const HEIGHT = 6;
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

describe('removeRimLine', () => {
  const PANEL: [number, number, number] = [60, 100, 110];
  const LINE: [number, number, number] = [10, 12, 12];
  const SHADE: [number, number, number] = [30, 45, 48];
  const TAN: [number, number, number] = [200, 170, 120];
  const GROUND: [number, number, number] = [150, 190, 150];
  const area = { left: 0, right: 4, firstRow: 1, lastRow: 3 };
  const LINE_ROW = 2;

  function paintColumn(image: RawImage, x: number, below: [number, number, number], lineColour = LINE): void {
    setPixel(image, x, 1, GROUND);
    setPixel(image, x, LINE_ROW, lineColour);
    setPixel(image, x, LINE_ROW + 1, SHADE);
    setPixel(image, x, LINE_ROW + 2, below);
    setPixel(image, x, LINE_ROW + 3, below);
  }

  const colourAt = (image: RawImage, x: number, y: number) => Array.from(image.rgba.slice((y * WIDTH + x) * 4, (y * WIDTH + x) * 4 + 3));

  it('repaints the line and shade rows with the panel colour below', () => {
    const suitcase = blankImage();
    paintColumn(suitcase, 1, PANEL);

    removeRimLine(suitcase, blankImage(), area);

    expect(colourAt(suitcase, 1, LINE_ROW)).toEqual(PANEL);
    expect(colourAt(suitcase, 1, LINE_ROW + 1)).toEqual(PANEL);
    expect(alphaAt(suitcase, 1, LINE_ROW)).toBe(255);
    expect(colourAt(suitcase, 1, LINE_ROW + 2)).toEqual(PANEL);
  });

  it('hands the pixels above the line, from the first row of the area, to the window mask', () => {
    const suitcase = blankImage();
    const windowMask = blankImage();
    paintColumn(suitcase, 1, PANEL);
    setPixel(suitcase, 1, 0, GROUND);

    removeRimLine(suitcase, windowMask, area);

    expect(alphaAt(suitcase, 1, 1)).toBe(0);
    expect(alphaAt(windowMask, 1, 1)).toBe(255);
    expect(alphaAt(suitcase, 1, 0)).toBe(255);
    expect(alphaAt(windowMask, 1, 0)).toBe(0);
  });

  it('leaves clasp columns, where the pixels below the line are tan, untouched', () => {
    const suitcase = blankImage();
    const windowMask = blankImage();
    paintColumn(suitcase, 2, TAN);

    removeRimLine(suitcase, windowMask, area);

    expect(colourAt(suitcase, 2, LINE_ROW)).toEqual(LINE);
    expect(colourAt(suitcase, 2, LINE_ROW + 1)).toEqual(SHADE);
    expect(alphaAt(suitcase, 2, 1)).toBe(255);
    expect(alphaAt(windowMask, 2, 1)).toBe(0);
  });

  it('gives a short gap between two columns with the same line row that row', () => {
    const suitcase = blankImage();
    paintColumn(suitcase, 0, PANEL);
    paintColumn(suitcase, 1, PANEL, GROUND);
    paintColumn(suitcase, 2, PANEL);

    removeRimLine(suitcase, blankImage(), area);

    expect(colourAt(suitcase, 1, LINE_ROW + 1)).toEqual(PANEL);
    expect(alphaAt(suitcase, 1, 1)).toBe(0);
  });

  it('does nothing outside the columns of the area', () => {
    const suitcase = blankImage();
    paintColumn(suitcase, 6, PANEL);

    removeRimLine(suitcase, blankImage(), area);

    expect(colourAt(suitcase, 6, LINE_ROW)).toEqual(LINE);
    expect(alphaAt(suitcase, 6, 1)).toBe(255);
  });
});
