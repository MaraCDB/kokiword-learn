import type { Box } from '../../src/scene/box';
import { floodFromEdges } from './holes';
import type { RawImage } from './sharp-io';

export interface PaintedWindowLimits {
  colourBitsDropped: number;
  minColourCount: number;
  bridgeRadius: number;
}

const OPAQUE = 255;

const neighboursOf = (pixel: number, width: number, height: number): number[] => {
  const x = pixel % width;
  const neighbours: number[] = [];
  if (x > 0) neighbours.push(pixel - 1);
  if (x < width - 1) neighbours.push(pixel + 1);
  if (pixel >= width) neighbours.push(pixel - width);
  if (pixel < width * (height - 1)) neighbours.push(pixel + width);
  return neighbours;
};

const boxPixels = (box: Box, width: number): number[] => {
  const pixels: number[] = [];
  for (let y = box.top; y < box.top + box.height; y++) {
    for (let x = box.left; x < box.left + box.width; x++) pixels.push(y * width + x);
  }
  return pixels;
};

function floodFrom(seeds: readonly number[], width: number, height: number, canEnter: (pixel: number) => boolean): Uint8Array {
  const reached = new Uint8Array(width * height);
  const stack = [...seeds];
  while (stack.length) {
    const pixel = stack.pop()!;
    if (reached[pixel] || !canEnter(pixel)) continue;
    reached[pixel] = 1;
    stack.push(...neighboursOf(pixel, width, height));
  }
  return reached;
}

function squareFilter(mask: Uint8Array, width: number, height: number, radius: number, keep: 'all' | 'any'): Uint8Array {
  const passOnce = (source: Uint8Array, length: number, lines: number, indexOf: (line: number, step: number) => number) => {
    const result = new Uint8Array(source.length);
    const prefix = new Uint32Array(length + 1);
    for (let line = 0; line < lines; line++) {
      for (let step = 0; step < length; step++) prefix[step + 1] = prefix[step] + source[indexOf(line, step)];
      for (let step = 0; step < length; step++) {
        const from = step - radius;
        const to = step + radius;
        const count = prefix[Math.min(to, length - 1) + 1] - prefix[Math.max(from, 0)];
        const isKept = keep === 'all' ? from >= 0 && to < length && count === 2 * radius + 1 : count > 0;
        result[indexOf(line, step)] = isKept ? 1 : 0;
      }
    }
    return result;
  };
  const horizontal = passOnce(mask, width, height, (row, x) => row * width + x);
  return passOnce(horizontal, height, width, (column, y) => y * width + column);
}

/**
 * Mask (1 inside) of the opaque painted window around `sample`, a box drawn well inside the painting.
 * The colours found at least `minColourCount` times in `sample` (each channel shifted right by `colourBitsDropped`)
 * make the painting's palette; the window grows from `sample` through palette colours, loses the bridges
 * narrower than `2 * bridgeRadius + 1` pixels into look-alike colours on the frame, and gets its enclosed holes filled.
 */
export function paintedWindowMask(image: RawImage, sample: Box, limits: PaintedWindowLimits): Uint8Array {
  const { rgba, width, height } = image;
  const colourOf = (pixel: number) =>
    ((rgba[pixel * 4] >> limits.colourBitsDropped) << 16) |
    ((rgba[pixel * 4 + 1] >> limits.colourBitsDropped) << 8) |
    (rgba[pixel * 4 + 2] >> limits.colourBitsDropped);
  const isOpaque = (pixel: number) => rgba[pixel * 4 + 3] === OPAQUE;
  const samplePixels = boxPixels(sample, width).filter(isOpaque);

  const colourCounts = new Map<number, number>();
  for (const pixel of samplePixels) colourCounts.set(colourOf(pixel), (colourCounts.get(colourOf(pixel)) ?? 0) + 1);
  const palette = new Set([...colourCounts].flatMap(([colour, count]) => (count >= limits.minColourCount ? [colour] : [])));

  const reached = floodFrom(samplePixels, width, height, (pixel) => isOpaque(pixel) && palette.has(colourOf(pixel)));
  const painted = withHolesFilled(reached, width, height);
  const core = squareFilter(painted, width, height, limits.bridgeRadius, 'all');
  const sampleCore = floodFrom(samplePixels, width, height, (pixel) => core[pixel] === 1);
  const regrown = squareFilter(sampleCore, width, height, limits.bridgeRadius, 'any');
  return withHolesFilled(regrown.map((isRegrown, pixel) => isRegrown & painted[pixel]), width, height);
}

/**
 * `mask` grown, inside `boxes` only, through the opaque pixels connected to it whose colour `isRemnant` accepts,
 * then closed inside `boxes` with a square of `closeRadius` (notches narrower than `2 * closeRadius + 1` pixels
 * get filled) and with its enclosed holes filled: takes in the painting bits the palette missed on the window edges.
 */
export function growIntoRemnants(
  image: RawImage,
  mask: Uint8Array,
  boxes: readonly Box[],
  isRemnant: (red: number, green: number, blue: number) => boolean,
  closeRadius = 0,
): Uint8Array {
  const { rgba, width, height } = image;
  const inBoxes = new Uint8Array(width * height);
  for (const box of boxes) {
    for (const pixel of boxPixels(box, width)) inBoxes[pixel] = 1;
  }
  const canEnter = (pixel: number) =>
    mask[pixel] === 1 ||
    (inBoxes[pixel] === 1 &&
      rgba[pixel * 4 + 3] === OPAQUE &&
      isRemnant(rgba[pixel * 4], rgba[pixel * 4 + 1], rgba[pixel * 4 + 2]));
  const seeds: number[] = [];
  mask.forEach((isInside, pixel) => {
    if (isInside) seeds.push(pixel);
  });
  const grown = floodFrom(seeds, width, height, canEnter);
  const closed = squareFilter(squareFilter(grown, width, height, closeRadius, 'any'), width, height, closeRadius, 'all');
  return withHolesFilled(grown.map((isGrown, pixel) => isGrown | (closed[pixel] & inBoxes[pixel])), width, height);
}

function withHolesFilled(mask: Uint8Array, width: number, height: number): Uint8Array {
  const outside = floodFromEdges(width, height, (pixel) => mask[pixel] === 0);
  return outside.map((isOutside) => (isOutside ? 0 : 1));
}

/**
 * Opaque copy of `image` where every pixel outside `mask` takes the colour of its nearest pixel inside it,
 * counted in steps between neighbours, so frame details never show up in a painting cut from the window.
 */
export function extendBeyondMask(image: RawImage, mask: Uint8Array): RawImage {
  const { width, height } = image;
  const rgba = new Uint8Array(image.rgba.length);
  const filled = new Uint8Array(width * height);
  const copyColour = (from: number, to: number) => {
    rgba.set(image.rgba.subarray(from * 4, from * 4 + 3), to * 4);
    rgba[to * 4 + 3] = OPAQUE;
    filled[to] = 1;
  };
  let frontier: number[] = [];
  mask.forEach((isInside, pixel) => {
    if (!isInside) return;
    copyColour(pixel, pixel);
    frontier.push(pixel);
  });
  while (frontier.length) {
    const next: number[] = [];
    for (const pixel of frontier) {
      for (const neighbour of neighboursOf(pixel, width, height)) {
        if (filled[neighbour]) continue;
        rgba.set(rgba.subarray(pixel * 4, pixel * 4 + 4), neighbour * 4);
        filled[neighbour] = 1;
        next.push(neighbour);
      }
    }
    frontier = next;
  }
  return { rgba, width, height };
}

/**
 * Makes every pixel inside any of `masks` fully transparent.
 */
export function clearMasked(image: RawImage, masks: readonly Uint8Array[]): void {
  for (const mask of masks) {
    mask.forEach((isInside, pixel) => {
      if (isInside) image.rgba[pixel * 4 + 3] = 0;
    });
  }
}
