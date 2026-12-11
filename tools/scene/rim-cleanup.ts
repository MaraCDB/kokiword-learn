import type { Box } from '../../src/scene/box';
import { fromRgba, readRgba, writeImage, type RawImage } from '../images/sharp-io';

const OPAQUE = 255;

export interface LeftoverRule {
  box: Box;
  isLeftover(red: number, green: number, blue: number): boolean;
}

const neighboursOf = (pixel: number, width: number, height: number): number[] => {
  const x = pixel % width;
  const neighbours: number[] = [];
  if (x > 0) neighbours.push(pixel - 1);
  if (x < width - 1) neighbours.push(pixel + 1);
  if (pixel >= width) neighbours.push(pixel - width);
  if (pixel < width * (height - 1)) neighbours.push(pixel + width);
  return neighbours;
};

/**
 * Hands the leftover painting bits that touch a window over to the window. A pixel of `suitcase` is a leftover when it
 * is opaque, lies in the box of a rule and that rule accepts its colour. Every leftover reachable from the window
 * through leftovers becomes transparent in `suitcase` and opaque in `windowMask`, so the ground painting shows there
 * instead. Returns how many pixels moved.
 */
export function handLeftoversToWindow(suitcase: RawImage, windowMask: RawImage, rules: readonly LeftoverRule[]): number {
  const { width, height } = suitcase;
  const isLeftover = new Uint8Array(width * height);
  for (const { box, isLeftover: accepts } of rules) {
    for (let y = box.top; y < box.top + box.height; y++) {
      for (let x = box.left; x < box.left + box.width; x++) {
        const pixel = y * width + x;
        const at = pixel * 4;
        if (suitcase.rgba[at + 3] === OPAQUE && accepts(suitcase.rgba[at], suitcase.rgba[at + 1], suitcase.rgba[at + 2])) {
          isLeftover[pixel] = 1;
        }
      }
    }
  }
  const isInsideWindow = (pixel: number) => windowMask.rgba[pixel * 4 + 3] === OPAQUE;
  const stack: number[] = [];
  isLeftover.forEach((isCandidate, pixel) => {
    if (isCandidate && neighboursOf(pixel, width, height).some(isInsideWindow)) stack.push(pixel);
  });
  let moved = 0;
  while (stack.length) {
    const pixel = stack.pop()!;
    if (!isLeftover[pixel] || isInsideWindow(pixel)) continue;
    suitcase.rgba.fill(0, pixel * 4, pixel * 4 + 4);
    windowMask.rgba.fill(OPAQUE, pixel * 4, pixel * 4 + 4);
    moved++;
    stack.push(...neighboursOf(pixel, width, height));
  }
  return moved;
}

/**
 * Runs `handLeftoversToWindow` on a suitcase image file and the matching window mask file, rewriting both.
 */
export async function cleanWindowEdgeFiles(suitcaseFile: string, windowMaskFile: string, rules: readonly LeftoverRule[]): Promise<void> {
  const suitcase = await readRgba(suitcaseFile);
  const windowMask = await readRgba(windowMaskFile);
  handLeftoversToWindow(suitcase, windowMask, rules);
  await writeImage(fromRgba(suitcase).png(), suitcaseFile);
  await writeImage(fromRgba(windowMask).png(), windowMaskFile);
}
