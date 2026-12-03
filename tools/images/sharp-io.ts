import { mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import sharp from 'sharp';

export interface RawImage {
  rgba: Uint8Array;
  width: number;
  height: number;
}

const DEFAULT_KOKI_SOURCE = resolve(process.cwd(), '..', '_materiale', 'lab', 'Koki');

/**
 * Folder with the source artwork, by default `../_materiale/lab/Koki` relative to the repo root; override with the KOKI_SOURCE environment variable.
 */
export function kokiPath(...segments: string[]): string {
  return join(process.env.KOKI_SOURCE ?? DEFAULT_KOKI_SOURCE, ...segments);
}

/**
 * Decodes an image file (or a region of it) to raw RGBA.
 */
export async function readRgba(file: string, region?: { left: number; top: number; width: number; height: number }): Promise<RawImage> {
  const pipeline = sharp(file).ensureAlpha();
  const { data, info } = await (region ? pipeline.extract(region) : pipeline).raw().toBuffer({ resolveWithObject: true });
  return { rgba: new Uint8Array(data.buffer, data.byteOffset, data.length), width: info.width, height: info.height };
}

/**
 * Wraps raw RGBA data in a sharp pipeline.
 */
export function fromRgba(image: RawImage): sharp.Sharp {
  return sharp(image.rgba, { raw: { width: image.width, height: image.height, channels: 4 } });
}

/**
 * Writes the pipeline to `file`, creating the parent folder first.
 */
export async function writeImage(pipeline: sharp.Sharp, file: string): Promise<void> {
  await mkdir(dirname(file), { recursive: true });
  await pipeline.toFile(file);
  console.log(`Wrote ${file}`);
}
