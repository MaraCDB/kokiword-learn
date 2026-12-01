import { resolve } from 'node:path';
import { floodFromEdges } from './holes';
import { fromRgba, kokiPath, readRgba, writeImage } from './sharp-io';

const BACKGROUND_THRESHOLD = 222;
const MAX_CHROMA = 14;
const WEBP_QUALITY = 85;

const suitcase = await readRgba(kokiPath('valigia_palco_chiusa.jpg'));
const isBackground = (pixel: number) => {
  const red = suitcase.rgba[pixel * 4];
  const green = suitcase.rgba[pixel * 4 + 1];
  const blue = suitcase.rgba[pixel * 4 + 2];
  return (
    red >= BACKGROUND_THRESHOLD &&
    green >= BACKGROUND_THRESHOLD &&
    blue >= BACKGROUND_THRESHOLD &&
    Math.max(red, green, blue) - Math.min(red, green, blue) < MAX_CHROMA
  );
};
floodFromEdges(suitcase.width, suitcase.height, isBackground).forEach((isReached, pixel) => {
  if (isReached) suitcase.rgba[pixel * 4 + 3] = 0;
});
await writeImage(
  fromRgba(suitcase).trim().webp({ quality: WEBP_QUALITY }),
  resolve('public/assets/suitcase-closed.webp'),
);
