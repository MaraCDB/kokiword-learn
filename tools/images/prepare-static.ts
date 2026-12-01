import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import sharp from 'sharp';
import type { Box } from '../../src/scene/box';
import { enclosedHoles, floodFromEdges } from './holes';
import { fromRgba, kokiPath, readRgba, writeImage } from './sharp-io';

const TEXTURE_WEBP_QUALITY = 80;
const WINDOW_COUNT = 2;

await writeImage(
  sharp(kokiPath('texture_paws.jpg')).webp({ quality: TEXTURE_WEBP_QUALITY }),
  resolve('public/assets/texture-paws.webp'),
);

const mockup = await readRgba(kokiPath('valigia_vuota_mockup.png'));
const isTransparent = (pixel: number) => mockup.rgba[pixel * 4 + 3] === 0;
const outside = floodFromEdges(mockup.width, mockup.height, isTransparent);
const windows = enclosedHoles(mockup.rgba, mockup.width, mockup.height)
  .sort((a, b) => b.width * b.height - a.width * a.height)
  .slice(0, WINDOW_COUNT)
  .sort((a, b) => a.top - b.top);
if (windows.length < WINDOW_COUNT) throw new Error(`Expected ${WINDOW_COUNT} windows, found ${windows.length}`);
const [lid, base] = windows;

async function writeMask(box: Box, fileName: string): Promise<void> {
  const mask = new Uint8Array(mockup.width * mockup.height * 4);
  for (let y = box.top; y < box.top + box.height; y++) {
    for (let x = box.left; x < box.left + box.width; x++) {
      const offset = (y * mockup.width + x) * 4;
      if (isTransparent(y * mockup.width + x) && !outside[y * mockup.width + x]) mask.fill(255, offset, offset + 4);
    }
  }
  await writeImage(fromRgba({ rgba: mask, width: mockup.width, height: mockup.height }).png(), resolve('public/assets/scene', fileName));
}

await writeMask(lid, 'window-lid.png');
await writeMask(base, 'window-base.png');
await writeFile(resolve('src/scene/windows.json'), `${JSON.stringify({ lid, base }, null, 2)}\n`);
