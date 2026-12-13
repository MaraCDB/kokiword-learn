import { floodFromEdges, growThroughSmoothShade } from './holes';
import type { RawImage } from './sharp-io';

const BACKGROUND_THRESHOLD = 222;
const MAX_CHROMA = 14;
const SHADE_MIN_CHANNEL = 150;
const SHADE_MAX_CHROMA = 16;
const SHADE_MAX_STEP = 4;

/**
 * Makes the near-white studio background of a photographed object transparent, including its soft shadow,
 * and returns the mask of the removed pixels (1 = background).
 */
export function removeWhiteBackground(image: RawImage): Uint8Array {
  const isBackground = (pixel: number) => {
    const red = image.rgba[pixel * 4];
    const green = image.rgba[pixel * 4 + 1];
    const blue = image.rgba[pixel * 4 + 2];
    return (
      red >= BACKGROUND_THRESHOLD &&
      green >= BACKGROUND_THRESHOLD &&
      blue >= BACKGROUND_THRESHOLD &&
      Math.max(red, green, blue) - Math.min(red, green, blue) < MAX_CHROMA
    );
  };
  const background = floodFromEdges(image.width, image.height, isBackground);
  growThroughSmoothShade(background, image.rgba, image.width, image.height, {
    minChannel: SHADE_MIN_CHANNEL,
    maxChroma: SHADE_MAX_CHROMA,
    maxStep: SHADE_MAX_STEP,
  });
  background.forEach((isReached, pixel) => {
    if (isReached) image.rgba[pixel * 4 + 3] = 0;
  });
  return background;
}
