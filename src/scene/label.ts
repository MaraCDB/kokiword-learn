import type { Box } from './box';
import type { Point } from './motion';

export interface AnimalCrop {
  crop: { width: number; height: number };
  still: Box;
}

/**
 * Point under the visible animal, in canvas units: the centre of its still pose
 * horizontally and the bottom of that pose plus `gap` vertically.
 */
export function labelAnchor(box: Box, { crop, still }: AnimalCrop, gap: number): Point {
  return {
    x: box.left + ((still.left + still.width / 2) / crop.width) * box.width,
    y: box.top + ((still.top + still.height) / crop.height) * box.height + gap,
  };
}

/**
 * Horizontal centre for a label of the given width: the anchor, moved just enough
 * to keep the label between `minEdge` and `maxEdge`.
 */
export function labelCenterX(anchorX: number, labelWidth: number, minEdge: number, maxEdge: number): number {
  return Math.min(Math.max(anchorX, minEdge + labelWidth / 2), maxEdge - labelWidth / 2);
}
