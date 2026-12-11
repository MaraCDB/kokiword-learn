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
 * Runs `handLeftoversToWindow` (and `removeRimLine` when `rimLineArea` is given) on a suitcase image file and the
 * matching window mask file, rewriting both.
 */
export async function cleanWindowEdgeFiles(
  suitcaseFile: string,
  windowMaskFile: string,
  rules: readonly LeftoverRule[],
  rimLineArea?: RimLineArea,
): Promise<void> {
  const suitcase = await readRgba(suitcaseFile);
  const windowMask = await readRgba(windowMaskFile);
  handLeftoversToWindow(suitcase, windowMask, rules);
  if (rimLineArea) removeRimLine(suitcase, windowMask, rimLineArea);
  await writeImage(fromRgba(suitcase).png(), suitcaseFile);
  await writeImage(fromRgba(windowMask).png(), windowMaskFile);
}

export interface RimLineArea {
  left: number;
  right: number;
  firstRow: number;
  lastRow: number;
}

const DARK_LINE_LIGHTNESS = 70;
const PANEL_ROWS_BELOW_LINE = 3;
const CLASP_RED_OVER_BLUE = 22;
const LINE_GAP_LIMIT = 8;

/**
 * Removes the dark outline along the top of the front panel inside `area`, column by column, so the ground meets the
 * panel directly. The line row of a column is its first dark opaque row. Columns whose pixels below the line are clasp
 * tan stay as they are, and gaps of up to `LINE_GAP_LIMIT` columns between two columns with the same line row take
 * that row. In every column with a line, the pixels above the line from `area.firstRow` go to the window, and the line
 * row plus the soft shade row under it are repainted with the panel colour two rows below the line.
 */
export function removeRimLine(suitcase: RawImage, windowMask: RawImage, area: RimLineArea): void {
  const { width } = suitcase;
  const lineRows = new Int16Array(width).fill(-1);
  const at = (x: number, y: number) => (y * width + x) * 4;
  const lightnessAt = (x: number, y: number) => (suitcase.rgba[at(x, y)] + suitcase.rgba[at(x, y) + 1] + suitcase.rgba[at(x, y) + 2]) / 3;
  const paint = (x: number, y: number, [red, green, blue]: [number, number, number]) =>
    suitcase.rgba.set([red, green, blue, OPAQUE], at(x, y));
  const isPanelBelow = (x: number, lineRow: number) => {
    const below = at(x, lineRow + PANEL_ROWS_BELOW_LINE);
    return suitcase.rgba[below + 3] === OPAQUE && suitcase.rgba[below] - suitcase.rgba[below + 2] < CLASP_RED_OVER_BLUE;
  };
  for (let x = area.left; x <= area.right; x++) {
    let lineRow = -1;
    for (let y = area.firstRow; y <= area.lastRow && lineRow < 0; y++) {
      if (suitcase.rgba[at(x, y) + 3] === OPAQUE && lightnessAt(x, y) < DARK_LINE_LIGHTNESS) lineRow = y;
    }
    if (lineRow >= 0 && isPanelBelow(x, lineRow)) lineRows[x] = lineRow;
  }
  for (let x = area.left + 1; x < area.right; x++) {
    if (lineRows[x] >= 0 || lineRows[x - 1] < 0) continue;
    let gapEnd = x;
    while (gapEnd <= area.right && gapEnd - x < LINE_GAP_LIMIT && lineRows[gapEnd] < 0) gapEnd++;
    if (lineRows[gapEnd] === lineRows[x - 1]) lineRows.fill(lineRows[x - 1], x, gapEnd);
  }
  lineRows.forEach((lineRow, x) => {
    if (lineRow < 0) return;
    for (let y = area.firstRow; y < lineRow; y++) {
      suitcase.rgba.fill(0, at(x, y), at(x, y) + 4);
      windowMask.rgba.fill(OPAQUE, at(x, y), at(x, y) + 4);
    }
    const panel = at(x, lineRow + 2);
    const panelColour: [number, number, number] = [suitcase.rgba[panel], suitcase.rgba[panel + 1], suitcase.rgba[panel + 2]];
    paint(x, lineRow, panelColour);
    paint(x, lineRow + 1, panelColour);
  });
}
