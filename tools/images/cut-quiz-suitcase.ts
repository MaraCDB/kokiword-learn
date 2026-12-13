import { writeFile } from 'node:fs/promises';
import type { Box } from '../../src/scene/box';
import { floodFromEdges } from './holes';
import { fromRgba, kokiPath, readRgba, writeImage, type RawImage } from './sharp-io';
import { removeWhiteBackground } from './white-background';

const WEBP_QUALITY = 85;
const CLOSED_SOURCE = kokiPath('Ambienti', 'Quiz', 'valigia-quiz-chiusa.png');
const OPEN_SOURCE = kokiPath('Ambienti', 'Quiz', 'valigia-quiz-aperta.png');
const GEOMETRY_FILE = 'src/quiz/quiz-suitcase.json';
const LID_SEED = { x: 650, y: 250 };
const STAGE_SEED = { x: 650, y: 450 };
const HINGE_GAP_SEED = { x: 650, y: 403 };
const MIN_COMPONENT_PIXELS = 500;
const QUESTION_WINDOW: Box = { left: 560, top: 128, width: 200, height: 120 };
const QUESTION_BORDER_RADIUS = 14;
const QUESTION_SOLID_RADIUS = 2;
const QUESTION_EDGE_LUMA_FROM = 120;
const QUESTION_EDGE_LUMA_TO = 190;

const isBeige = (red: number, green: number, blue: number) =>
  red >= 175 && green >= 145 && red - blue >= 32 && red - blue <= 95;

const isGapWhite = (red: number, green: number, blue: number) =>
  Math.min(red, green, blue) >= 200 && Math.max(red, green, blue) - Math.min(red, green, blue) < 20;

const isQuestionYellow = (red: number, green: number, blue: number) => red >= 225 && green >= 185 && blue <= 130;

const luma = (red: number, green: number, blue: number) => 0.299 * red + 0.587 * green + 0.114 * blue;

function opaqueBounds(image: RawImage): Box {
  let minX = image.width;
  let minY = image.height;
  let maxX = -1;
  let maxY = -1;
  for (let pixel = 0; pixel < image.width * image.height; pixel++) {
    if (image.rgba[pixel * 4 + 3] === 0) continue;
    const x = pixel % image.width;
    const y = (pixel - x) / image.width;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  return { left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

function crop(image: RawImage, box: Box): RawImage {
  const rgba = new Uint8Array(box.width * box.height * 4);
  for (let row = 0; row < box.height; row++) {
    const from = ((box.top + row) * image.width + box.left) * 4;
    rgba.set(image.rgba.subarray(from, from + box.width * 4), row * box.width * 4);
  }
  return { rgba, width: box.width, height: box.height };
}

const toCanvas = (seed: { x: number; y: number }, bounds: Box) => ({ x: seed.x - bounds.left, y: seed.y - bounds.top });

function floodFrom(image: RawImage, seed: { x: number; y: number }, matches: (red: number, green: number, blue: number) => boolean): Uint8Array {
  const { rgba, width, height } = image;
  const flooded = new Uint8Array(width * height);
  const stack = [seed.y * width + seed.x];
  while (stack.length) {
    const pixel = stack.pop()!;
    if (flooded[pixel] || rgba[pixel * 4 + 3] === 0) continue;
    if (!matches(rgba[pixel * 4], rgba[pixel * 4 + 1], rgba[pixel * 4 + 2])) continue;
    flooded[pixel] = 1;
    const x = pixel % width;
    if (x > 0) stack.push(pixel - 1);
    if (x < width - 1) stack.push(pixel + 1);
    if (pixel >= width) stack.push(pixel - width);
    if (pixel < width * (height - 1)) stack.push(pixel + width);
  }
  return flooded;
}

function floodBeige(image: RawImage, seed: { x: number; y: number }): Uint8Array {
  const flooded = floodFrom(image, seed, isBeige);
  const outside = floodFromEdges(image.width, image.height, (pixel) => !flooded[pixel]);
  return flooded.map((_, pixel) => (outside[pixel] ? 0 : 1));
}

function clearHingeGap(image: RawImage): void {
  const gap = floodFrom(image, HINGE_GAP_SEED, isGapWhite);
  gap.forEach((isGap, pixel) => {
    if (isGap) image.rgba[pixel * 4 + 3] = 0;
  });
}

function removeSpecks(image: RawImage): void {
  const { rgba, width, height } = image;
  const visited = new Uint8Array(width * height);
  for (let start = 0; start < visited.length; start++) {
    if (visited[start] || rgba[start * 4 + 3] === 0) continue;
    const component: number[] = [];
    const stack = [start];
    visited[start] = 1;
    while (stack.length) {
      const pixel = stack.pop()!;
      component.push(pixel);
      const x = pixel % width;
      const neighbours = [x > 0 ? pixel - 1 : -1, x < width - 1 ? pixel + 1 : -1, pixel >= width ? pixel - width : -1, pixel < width * (height - 1) ? pixel + width : -1];
      for (const neighbour of neighbours) {
        if (neighbour < 0 || visited[neighbour] || rgba[neighbour * 4 + 3] === 0) continue;
        visited[neighbour] = 1;
        stack.push(neighbour);
      }
    }
    if (component.length < MIN_COMPONENT_PIXELS) for (const pixel of component) rgba[pixel * 4 + 3] = 0;
  }
}

function largestRectangle(mask: Uint8Array, width: number, height: number): Box {
  const heights = new Int32Array(width);
  let best: Box = { left: 0, top: 0, width: 0, height: 0 };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) heights[x] = mask[y * width + x] ? heights[x] + 1 : 0;
    const stack: number[] = [];
    for (let x = 0; x <= width; x++) {
      const currentHeight = x === width ? 0 : heights[x];
      while (stack.length && heights[stack[stack.length - 1]] >= currentHeight) {
        const barHeight = heights[stack.pop()!];
        const left = stack.length ? stack[stack.length - 1] + 1 : 0;
        if (barHeight * (x - left) > best.width * best.height) {
          best = { left, top: y - barHeight + 1, width: x - left, height: barHeight };
        }
      }
      stack.push(x);
    }
  }
  return best;
}

function measureFrontTop(image: RawImage, stage: Box): number {
  const tops: number[] = [];
  const startRow = stage.top + Math.floor(stage.height / 2);
  for (let x = stage.left; x < stage.left + stage.width; x += 4) {
    let row = startRow;
    while (row < image.height) {
      const pixel = (row * image.width + x) * 4;
      if (!isBeige(image.rgba[pixel], image.rgba[pixel + 1], image.rgba[pixel + 2])) break;
      row++;
    }
    tops.push(row);
  }
  tops.sort((a, b) => a - b);
  return tops[Math.floor(tops.length / 2)];
}

function cutQuestionMark(closedSource: RawImage, closedBounds: Box): RawImage {
  const { width, height, rgba } = closedSource;
  const yellow = new Uint8Array(width * height);
  for (let y = QUESTION_WINDOW.top; y < QUESTION_WINDOW.top + QUESTION_WINDOW.height; y++) {
    for (let x = QUESTION_WINDOW.left; x < QUESTION_WINDOW.left + QUESTION_WINDOW.width; x++) {
      const pixel = (y * width + x) * 4;
      if (isQuestionYellow(rgba[pixel], rgba[pixel + 1], rgba[pixel + 2])) yellow[y * width + x] = 1;
    }
  }
  const output = new Uint8Array(closedBounds.width * closedBounds.height * 4);
  const reach = QUESTION_BORDER_RADIUS;
  for (let y = QUESTION_WINDOW.top; y < QUESTION_WINDOW.top + QUESTION_WINDOW.height; y++) {
    for (let x = QUESTION_WINDOW.left; x < QUESTION_WINDOW.left + QUESTION_WINDOW.width; x++) {
      let nearest = Infinity;
      for (let offsetY = -reach; offsetY <= reach; offsetY++) {
        for (let offsetX = -reach; offsetX <= reach; offsetX++) {
          const neighbourX = x + offsetX;
          const neighbourY = y + offsetY;
          if (neighbourX < 0 || neighbourY < 0 || neighbourX >= width || neighbourY >= height) continue;
          if (yellow[neighbourY * width + neighbourX]) nearest = Math.min(nearest, Math.hypot(offsetX, offsetY));
        }
      }
      if (nearest > reach) continue;
      const source = (y * width + x) * 4;
      const target = ((y - closedBounds.top) * closedBounds.width + (x - closedBounds.left)) * 4;
      const red = rgba[source];
      const green = rgba[source + 1];
      const blue = rgba[source + 2];
      if (nearest <= QUESTION_SOLID_RADIUS && (isQuestionYellow(red, green, blue) || yellow[y * width + x])) {
        output.set([red, green, blue, 255], target);
        continue;
      }
      const edge = (luma(red, green, blue) - QUESTION_EDGE_LUMA_FROM) / (QUESTION_EDGE_LUMA_TO - QUESTION_EDGE_LUMA_FROM);
      const alpha = Math.round(255 * Math.min(1, Math.max(0, edge)));
      if (isQuestionYellow(red, green, blue)) output.set([red, green, blue, 255], target);
      else output.set([255, 255, 255, alpha], target);
    }
  }
  return { rgba: output, width: closedBounds.width, height: closedBounds.height };
}

const closedSource = await readRgba(CLOSED_SOURCE);
removeWhiteBackground(closedSource);
removeSpecks(closedSource);
const closedBounds = opaqueBounds(closedSource);
const closed = crop(closedSource, closedBounds);

const openSource = await readRgba(OPEN_SOURCE);
removeWhiteBackground(openSource);
removeSpecks(openSource);
clearHingeGap(openSource);
const openBounds = opaqueBounds(openSource);
const open = crop(openSource, openBounds);

const lid = largestRectangle(floodBeige(open, toCanvas(LID_SEED, openBounds)), open.width, open.height);
const stage = largestRectangle(floodBeige(open, toCanvas(STAGE_SEED, openBounds)), open.width, open.height);
const frontTop = measureFrontTop(open, stage);

const front: RawImage = { rgba: open.rgba.slice(), width: open.width, height: open.height };
front.rgba.fill(0, 0, frontTop * front.width * 4);

await writeImage(fromRgba(closed).webp({ quality: WEBP_QUALITY }), 'public/assets/quiz/closed.webp');
await writeImage(fromRgba(cutQuestionMark(closedSource, closedBounds)).webp({ quality: WEBP_QUALITY }), 'public/assets/quiz/closed-question.webp');
await writeImage(fromRgba(open).webp({ quality: WEBP_QUALITY }), 'public/assets/quiz/open.webp');
await writeImage(fromRgba(front).webp({ quality: WEBP_QUALITY }), 'public/assets/quiz/open-front.webp');

const geometry = {
  closed: { width: closed.width, height: closed.height },
  open: { width: open.width, height: open.height, lid, stage, frontTop },
};
await writeFile(GEOMETRY_FILE, `${JSON.stringify(geometry, null, 2)}\n`);
console.log(`Wrote ${GEOMETRY_FILE}`, JSON.stringify(geometry));
