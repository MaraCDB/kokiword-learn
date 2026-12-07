import sharp from 'sharp';
import type { Box } from '../../src/scene/box';
import { alphaBounds } from '../images/keying';
import { fromRgba, readRgba } from '../images/sharp-io';
import { keepLargestRegion, keyWhite } from '../images/white-keying';

const GRASS_STEP_FRACTION = 0.72;

export interface PropPlacement {
  name: string;
  sheet: string;
  source: Box;
  left: number;
  top: number;
  height: number;
  flip?: boolean;
}

export interface TuftVariation {
  source: number;
  height: number;
  flip: boolean;
}

/**
 * Cuts the object at `source` out of a details sheet on a white background, trimmed to its visible pixels.
 * Only the largest region is kept; `keyEnclosedWhite` also clears the white gaps enclosed by the object.
 */
export async function cutFromSheet(sheetFile: string, source: Box, keyEnclosedWhite = false): Promise<Buffer> {
  const image = await readRgba(sheetFile, source);
  keyWhite(image.rgba, image.width, image.height, keyEnclosedWhite);
  keepLargestRegion(image.rgba, image.width, image.height);
  const bounds = alphaBounds(image.rgba, image.width, image.height, 0);
  if (!bounds) throw new Error(`Nothing left after keying ${sheetFile} at ${JSON.stringify(source)}`);
  return fromRgba(image).extract(bounds).png().toBuffer();
}

/**
 * `cutOut` resized to `height`, mirrored when `flip` is set, with its new width.
 */
export async function scaled(cutOut: Buffer, height: number, flip = false): Promise<{ data: Buffer; width: number }> {
  const { data, info } = await sharp(cutOut).resize({ height }).flop(flip).png().toBuffer({ resolveWithObject: true });
  return { data, width: info.width };
}

/**
 * Overlays of tufts standing on `bottomY` from `startX` to `endX`, cycling through `variations`;
 * each tuft overlaps the previous one, stepping `stepFraction` of its width, and the last one ends at `endX`.
 */
export async function scatterTufts(
  cutOuts: Buffer[],
  variations: readonly TuftVariation[],
  startX: number,
  endX: number,
  bottomY: number,
  stepFraction = GRASS_STEP_FRACTION,
): Promise<sharp.OverlayOptions[]> {
  const tufts: sharp.OverlayOptions[] = [];
  for (let left = startX, index = 0; left < endX; index++) {
    const variation = variations[index % variations.length];
    const tuft = await scaled(cutOuts[variation.source], variation.height, variation.flip);
    tufts.push({ input: tuft.data, left: Math.min(left, endX - tuft.width), top: bottomY - variation.height });
    left += Math.round(tuft.width * stepFraction);
  }
  return tufts;
}
