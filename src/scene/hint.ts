import type { Box } from './box';
import type { Point } from './motion';

/** Hint finger image, relative to the assets folder. */
export const HINT_FILE = 'hint/ditino.webp';

/** Region of `ditino.jpg` (1024x1024) that holds the whole drawing, rays included. */
export const HINT_SOURCE_CROP: Box = { left: 170, top: 30, width: 600, height: 980 };

/** Fingertip in `ditino.jpg` pixels: the top of the index finger outline. */
export const HINT_SOURCE_TIP: Point = { x: 460, y: 275 };
