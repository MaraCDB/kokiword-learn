import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { kokiPath, writeImage } from './sharp-io';
import { measureWindows, writeWindowMasks } from './suitcase-windows';

const TEXTURE_WEBP_QUALITY = 80;

await writeImage(
  sharp(kokiPath('texture_paws.jpg')).webp({ quality: TEXTURE_WEBP_QUALITY }),
  resolve('public/assets/texture-paws.webp'),
);

const openSuitcaseFile = kokiPath('valigia_vuota_mockup.png');
const windows = await measureWindows(openSuitcaseFile);
await writeWindowMasks(openSuitcaseFile, windows, resolve('public/assets/scene'));
await writeFile(resolve('src/scene/windows.json'), `${JSON.stringify(windows, null, 2)}\n`);
