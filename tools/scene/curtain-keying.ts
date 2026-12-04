const MIN_RED_OVER_GREEN = 40;
const MIN_BLUE_OVER_GREEN = -12;
const OPAQUE = 255;

/**
 * True for the rose of the stage curtain: clearly redder than green, and not tan or gold (blue far below green).
 */
export function isCurtainPixel(red: number, green: number, blue: number): boolean {
  return red - green >= MIN_RED_OVER_GREEN && blue - green >= MIN_BLUE_OVER_GREEN;
}

/**
 * One byte per pixel, 255 where the interleaved pixels (`channels` bytes each, red first) are curtain rose, 0 elsewhere.
 */
export function curtainMask(pixels: Uint8Array, channels: number): Uint8Array {
  const mask = new Uint8Array(pixels.length / channels);
  for (let pixel = 0; pixel < mask.length; pixel++) {
    const offset = pixel * channels;
    if (isCurtainPixel(pixels[offset], pixels[offset + 1], pixels[offset + 2])) mask[pixel] = OPAQUE;
  }
  return mask;
}
