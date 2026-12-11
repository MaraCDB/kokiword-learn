import { resolve } from 'node:path';
import sharp from 'sharp';
import { floodFromEdges, growThroughSmoothShade } from './holes';
import { fromRgba, kokiPath, readRgba, writeImage } from './sharp-io';

const BACKGROUND_THRESHOLD = 222;
const MAX_CHROMA = 14;
const SHADE_MIN_CHANNEL = 150;
const SHADE_MAX_CHROMA = 16;
const SHADE_MAX_STEP = 4;
const WEBP_QUALITY = 85;
const FAVICON_SIZE = 64;
const SUITCASE_OPTION = '--suitcase';
const PAINTED_CLOSED_SUITCASES = ['teatro', 'bosco', 'mare'];
const USAGE =
  'Usage: tsx tools/images/cut-closed-suitcase.ts [--suitcase teatro|bosco|mare <closed suitcase png with transparent background>]';

async function cutParcoSuitcase(): Promise<void> {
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
  const background = floodFromEdges(suitcase.width, suitcase.height, isBackground);
  growThroughSmoothShade(background, suitcase.rgba, suitcase.width, suitcase.height, {
    minChannel: SHADE_MIN_CHANNEL,
    maxChroma: SHADE_MAX_CHROMA,
    maxStep: SHADE_MAX_STEP,
  });
  background.forEach((isReached, pixel) => {
    if (isReached) suitcase.rgba[pixel * 4 + 3] = 0;
  });
  await writeImage(
    fromRgba(suitcase).trim().webp({ quality: WEBP_QUALITY }),
    resolve('public/assets/suitcase-closed.webp'),
  );
  await writeImage(
    sharp(resolve('public/assets/suitcase-closed.webp'))
      .resize(FAVICON_SIZE, FAVICON_SIZE, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png(),
    resolve('public/favicon.png'),
  );
}

async function cutPaintedClosedSuitcase(suitcaseName: string, closedSuitcaseFile: string): Promise<void> {
  await writeImage(
    sharp(resolve(closedSuitcaseFile)).trim().webp({ quality: WEBP_QUALITY }),
    resolve(`public/assets/suitcases/${suitcaseName}-closed.webp`),
  );
}

const suitcaseOptionAt = process.argv.indexOf(SUITCASE_OPTION);
if (suitcaseOptionAt < 0) {
  await cutParcoSuitcase();
} else {
  const [suitcaseName, closedSuitcaseFile] = process.argv.slice(suitcaseOptionAt + 1);
  if (!suitcaseName || !PAINTED_CLOSED_SUITCASES.includes(suitcaseName) || !closedSuitcaseFile) throw new Error(USAGE);
  await cutPaintedClosedSuitcase(suitcaseName, closedSuitcaseFile);
}
