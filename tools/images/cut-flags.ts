import { resolve } from 'node:path';
import { LANGUAGE_CODES } from '../../src/content/languages';
import { floodFromEdges } from './holes';
import { fromRgba, kokiPath, readRgba, writeImage } from './sharp-io';

const NEAR_WHITE = 235;
const FLAG_WIDTH_PX = 160;
const WEBP_QUALITY = 85;
const COLUMNS = [[88, 402], [466, 782], [842, 1162]];
const ROWS = [[128, 372], [458, 702]];

const sheetFile = kokiPath('set_bandiere.jpg');

for (const [rowIndex, [top, bottom]] of ROWS.entries()) {
  for (const [columnIndex, [left, right]] of COLUMNS.entries()) {
    const flag = await readRgba(sheetFile, { left, top, width: right - left, height: bottom - top });
    const isNearWhite = (pixel: number) =>
      flag.rgba[pixel * 4] > NEAR_WHITE && flag.rgba[pixel * 4 + 1] > NEAR_WHITE && flag.rgba[pixel * 4 + 2] > NEAR_WHITE;
    const background = floodFromEdges(flag.width, flag.height, isNearWhite);
    background.forEach((isReached, pixel) => {
      if (isReached) flag.rgba[pixel * 4 + 3] = 0;
    });
    await writeImage(
      fromRgba(flag).trim().resize({ width: FLAG_WIDTH_PX }).webp({ quality: WEBP_QUALITY }),
      resolve('public/assets/flags', `${LANGUAGE_CODES[rowIndex * COLUMNS.length + columnIndex]}.webp`),
    );
  }
}
