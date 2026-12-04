import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { kokiPath, writeImage } from './sharp-io';
import { measureWindows, writeWindowMasks } from './suitcase-windows';

const PLACEHOLDER_HUE = 290;
const PLACEHOLDER_SATURATION = 1.4;
const WEBP_QUALITY = 85;

const recolor = (source: string | Buffer) =>
  sharp(source).modulate({ hue: PLACEHOLDER_HUE, saturation: PLACEHOLDER_SATURATION });

const openSuitcaseFile = resolve('.superpowers/preview/teatro-open-placeholder.png');
await writeImage(recolor(kokiPath('valigia_vuota_mockup.png')).png(), openSuitcaseFile);

const windows = await measureWindows(openSuitcaseFile);
await writeWindowMasks(openSuitcaseFile, windows, resolve('public/assets/scene/teatro'));
await writeFile(resolve('src/scene/windows-teatro.json'), `${JSON.stringify(windows, null, 2)}\n`);

await writeImage(
  recolor(resolve('public/assets/suitcase-closed.webp')).webp({ quality: WEBP_QUALITY }),
  resolve('public/assets/suitcases/teatro-closed.webp'),
);
