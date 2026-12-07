import { describe, expect, it } from 'vitest';
import { clearMasked, extendBeyondMask, growIntoRemnants, paintedWindowMask } from './painted-window-keying';
import type { RawImage } from './sharp-io';

type Colour = [number, number, number, number];

const CLEAR: Colour = [0, 0, 0, 0];
const FRAME: Colour = [200, 80, 60, 255];
const SKY: Colour = [180, 225, 228, 255];
const FLOOR: Colour = [247, 231, 205, 255];
const LINE: Colour = [150, 140, 130, 255];
const ODD_SPOT: Colour = [20, 200, 20, 255];
const WIDTH = 30;
const HEIGHT = 24;
const LIMITS = { colourBitsDropped: 3, minColourCount: 3, bridgeRadius: 2 };
const SAMPLE = { left: 8, top: 6, width: 14, height: 10 };

function paint(image: RawImage, left: number, top: number, width: number, height: number, colour: Colour): void {
  for (let y = top; y < top + height; y++) {
    for (let x = left; x < left + width; x++) image.rgba.set(colour, (y * image.width + x) * 4);
  }
}

function paintedSuitcase(): RawImage {
  const image: RawImage = { rgba: new Uint8Array(WIDTH * HEIGHT * 4), width: WIDTH, height: HEIGHT };
  paint(image, 0, 0, WIDTH, HEIGHT, CLEAR);
  paint(image, 2, 2, 26, 20, FRAME);
  paint(image, 5, 4, 20, 8, SKY);
  paint(image, 5, 12, 20, 6, FLOOR);
  paint(image, 5, 15, 20, 1, LINE);
  paint(image, 12, 8, 2, 1, ODD_SPOT);
  paint(image, 14, 18, 1, 1, FLOOR);
  paint(image, 12, 19, 6, 2, FLOOR);
  return image;
}

const insideWindow = (mask: Uint8Array, x: number, y: number) => mask[y * WIDTH + x] === 1;

describe('paintedWindowMask', () => {
  const mask = paintedWindowMask(paintedSuitcase(), SAMPLE, LIMITS);

  it('covers the whole painting, its lines and its enclosed odd colours', () => {
    for (let y = 4; y < 18; y++) {
      for (let x = 5; x < 25; x++) expect(insideWindow(mask, x, y)).toBe(true);
    }
  });

  it('leaves out the frame, the transparent outside and look-alike colours behind a narrow bridge', () => {
    expect(insideWindow(mask, 3, 3)).toBe(false);
    expect(insideWindow(mask, 0, 0)).toBe(false);
    expect(insideWindow(mask, 14, 18)).toBe(false);
    expect(insideWindow(mask, 14, 20)).toBe(false);
    expect(mask.reduce((sum, inside) => sum + inside, 0)).toBe(20 * 14);
  });
});

describe('growIntoRemnants', () => {
  const REMNANT_BOX = { left: 25, top: 5, width: 3, height: 5 };
  const isGreen = (red: number, green: number) => green - red >= 100;

  function suitcaseWithRemnants(): RawImage {
    const image = paintedSuitcase();
    paint(image, 25, 6, 2, 1, ODD_SPOT);
    paint(image, 25, 8, 1, 1, ODD_SPOT);
    paint(image, 25, 12, 1, 1, ODD_SPOT);
    paint(image, 3, 6, 1, 1, ODD_SPOT);
    return image;
  }

  it('takes in the remnants touching the window inside the boxes, and nothing else', () => {
    const image = suitcaseWithRemnants();
    const grown = growIntoRemnants(image, paintedWindowMask(image, SAMPLE, LIMITS), [REMNANT_BOX], isGreen);
    expect(insideWindow(grown, 25, 6)).toBe(true);
    expect(insideWindow(grown, 26, 6)).toBe(true);
    expect(insideWindow(grown, 25, 8)).toBe(true);
    expect(insideWindow(grown, 25, 7)).toBe(false);
    expect(insideWindow(grown, 25, 12)).toBe(false);
    expect(insideWindow(grown, 3, 6)).toBe(false);
    expect(grown.reduce((sum, inside) => sum + inside, 0)).toBe(20 * 14 + 3);
  });

  it('fills the narrow notches between remnants when closing', () => {
    const image = suitcaseWithRemnants();
    const grown = growIntoRemnants(image, paintedWindowMask(image, SAMPLE, LIMITS), [REMNANT_BOX], isGreen, 1);
    expect(insideWindow(grown, 25, 7)).toBe(true);
    expect(insideWindow(grown, 25, 12)).toBe(false);
    expect(insideWindow(grown, 27, 3)).toBe(false);
  });
});

describe('extendBeyondMask', () => {
  it('keeps the masked colours and gives every other pixel the colour of its nearest masked pixel, opaque', () => {
    const image: RawImage = { rgba: new Uint8Array(5 * 1 * 4), width: 5, height: 1 };
    image.rgba.set([...FRAME, ...SKY, ...FLOOR, ...FRAME, ...CLEAR]);
    const extended = extendBeyondMask(image, new Uint8Array([0, 1, 1, 0, 0]));
    expect([...extended.rgba]).toEqual([...SKY, ...SKY, ...FLOOR, ...FLOOR, ...FLOOR]);
  });
});

describe('clearMasked', () => {
  it('makes only the masked pixels fully transparent', () => {
    const image = paintedSuitcase();
    clearMasked(image, [paintedWindowMask(image, SAMPLE, LIMITS)]);
    expect(image.rgba[(10 * WIDTH + 10) * 4 + 3]).toBe(0);
    expect(image.rgba[(3 * WIDTH + 3) * 4 + 3]).toBe(255);
    expect(image.rgba[(20 * WIDTH + 14) * 4 + 3]).toBe(255);
  });
});
