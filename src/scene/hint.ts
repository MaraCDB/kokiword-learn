import type { Box } from './box';
import type { AnimalCrop } from './label';
import type { Point } from './motion';

export const HINT_FILE = 'hint/ditino.webp';

export const HINT_SOURCE_CROP: Box = { left: 170, top: 30, width: 600, height: 980 };

export const HINT_SOURCE_TIP: Point = { x: 460, y: 275 };

export const HINT_WIDTH = 72;

/** Box of the finger inside a character box, in percent of that box: the fingertip on the centre of the still pose. */
export function hintPlacement(box: Box, { crop, still }: AnimalCrop): { left: number; top: number; width: number } {
  const height = (HINT_WIDTH * HINT_SOURCE_CROP.height) / HINT_SOURCE_CROP.width;
  const tipX = (HINT_WIDTH * (HINT_SOURCE_TIP.x - HINT_SOURCE_CROP.left)) / HINT_SOURCE_CROP.width;
  const tipY = (height * (HINT_SOURCE_TIP.y - HINT_SOURCE_CROP.top)) / HINT_SOURCE_CROP.height;
  const centerX = ((still.left + still.width / 2) / crop.width) * box.width;
  const centerY = ((still.top + still.height / 2) / crop.height) * box.height;
  return {
    left: ((centerX - tipX) / box.width) * 100,
    top: ((centerY - tipY) / box.height) * 100,
    width: (HINT_WIDTH / box.width) * 100,
  };
}
