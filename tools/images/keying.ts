import type { Box } from '../../src/scene/box';

const CLEAR_DISTANCE = 60;
const OPAQUE_DISTANCE = 140;
const DEFAULT_ALPHA_THRESHOLD = 16;
const MIN_UNMIX_COVERAGE = 0.5;

export type Rgb = readonly [number, number, number];

/**
 * Alpha (0-255) of a pixel keyed against the magenta (255, 0, 255) background.
 */
export function magentaAlpha(r: number, g: number, b: number): number {
  const distance = Math.hypot(255 - r, g, 255 - b);
  if (distance <= CLEAR_DISTANCE) return 0;
  if (distance >= OPAQUE_DISTANCE) return 255;
  return Math.round(((distance - CLEAR_DISTANCE) / (OPAQUE_DISTANCE - CLEAR_DISTANCE)) * 255);
}

/**
 * Median colour of the border pixels: the generated backgrounds are magenta-ish but differ from image to image.
 */
export function estimateBackground(rgba: Uint8Array, width: number, height: number): Rgb {
  const channels: number[][] = [[], [], []];
  const addPixel = (x: number, y: number) => {
    for (let channel = 0; channel < 3; channel++) channels[channel].push(rgba[(y * width + x) * 4 + channel]);
  };
  for (let x = 0; x < width; x++) {
    addPixel(x, 0);
    addPixel(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    addPixel(0, y);
    addPixel(width - 1, y);
  }
  const [r, g, b] = channels.map((values) => values.sort((a, c) => a - c)[values.length >> 1]);
  return [r, g, b];
}

/**
 * Replaces the alpha channel of an RGBA buffer with the magenta key and removes the background colour from semi-transparent pixels.
 * The background argument is the actual background colour: pixels are rescaled so that it maps exactly to (255, 0, 255) before keying.
 */
export function keyMagenta(rgba: Uint8Array, background: Rgb = [255, 0, 255]): void {
  const [backgroundRed, backgroundGreen, backgroundBlue] = background;
  for (let offset = 0; offset < rgba.length; offset += 4) {
    const alpha = magentaAlpha(
      Math.min(255, (rgba[offset] * 255) / backgroundRed),
      Math.max(0, rgba[offset + 1] - backgroundGreen),
      Math.min(255, (rgba[offset + 2] * 255) / backgroundBlue),
    );
    if (alpha > 0 && alpha < 255) {
      const coverage = alpha / 255;
      for (let channel = 0; channel < 3; channel++) {
        const mixed = rgba[offset + channel] - (1 - coverage) * background[channel];
        rgba[offset + channel] = Math.max(0, Math.min(255, Math.round(mixed / Math.max(coverage, MIN_UNMIX_COVERAGE))));
      }
    }
    rgba[offset + 3] = alpha;
  }
}

/**
 * Bounding box of the pixels whose alpha is above the threshold, or null when there are none.
 */
export function alphaBounds(
  rgba: Uint8Array,
  width: number,
  height: number,
  threshold = DEFAULT_ALPHA_THRESHOLD,
): Box | null {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (rgba[(y * width + x) * 4 + 3] <= threshold) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      maxY = y;
    }
  }
  return maxX < 0 ? null : { left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

/**
 * Smallest box containing both boxes.
 */
export function unionBox(a: Box, b: Box): Box {
  const left = Math.min(a.left, b.left);
  const top = Math.min(a.top, b.top);
  return {
    left,
    top,
    width: Math.max(a.left + a.width, b.left + b.width) - left,
    height: Math.max(a.top + a.height, b.top + b.height) - top,
  };
}

/**
 * Grows a box by `margin` pixels on every side, clamped to an image of the given size.
 */
export function expandBox(box: Box, margin: number, imageWidth: number, imageHeight: number): Box {
  const left = Math.max(0, box.left - margin);
  const top = Math.max(0, box.top - margin);
  return {
    left,
    top,
    width: Math.min(imageWidth, box.left + box.width + margin) - left,
    height: Math.min(imageHeight, box.top + box.height + margin) - top,
  };
}
