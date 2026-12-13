import { resolve } from 'node:path';
import sharp from 'sharp';
import { fromRgba, kokiPath, readRgba, writeImage } from './sharp-io';
import { removeWhiteBackground } from './white-background';

const WEBP_QUALITY = 85;
const FAVICON_SIZE = 64;
const SUITCASE_OPTION = '--suitcase';
const PAINTED_CLOSED_SUITCASES = ['teatro', 'bosco', 'mare'];
const USAGE =
  'Usage: tsx tools/images/cut-closed-suitcase.ts [--suitcase teatro|bosco|mare <closed suitcase png with transparent background>]';

async function cutParcoSuitcase(): Promise<void> {
  const suitcase = await readRgba(kokiPath('valigia_palco_chiusa.jpg'));
  removeWhiteBackground(suitcase);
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
