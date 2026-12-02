import { resolve } from 'node:path';
import sharp from 'sharp';
import { ANIMAL_IDS, ANIMAL_SOURCE_NAMES } from '../../src/content/animals';
import windows from '../../src/scene/windows.json' with { type: 'json' };
import { kokiPath, writeImage } from '../images/sharp-io';

const CANVAS_SIZE = 1024;
const WINDOW_BLEED_PX = 24;
const GROUND_SOURCE_FRACTION = 0.35;
const ANIMAL_HEIGHT_FRACTION = 0.15;
const PAW_LINE_FRACTION = 0.85;
const OUTPUT_FOLDER = resolve('assets-src/parco-placeholder');
const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 };

const blankCanvas = () => sharp({ create: { width: CANVAS_SIZE, height: CANVAS_SIZE, channels: 4, background: TRANSPARENT } });

async function placeOnCanvas(layer: Buffer, left: number, top: number, file: string): Promise<void> {
  await writeImage(blankCanvas().composite([{ input: layer, left, top }]).png(), resolve(OUTPUT_FOLDER, file));
}

async function coverWindow(source: sharp.Sharp, window: { left: number; top: number; width: number; height: number }, file: string) {
  const left = window.left - WINDOW_BLEED_PX;
  const top = window.top - WINDOW_BLEED_PX;
  const covered = await source
    .resize(window.width + 2 * WINDOW_BLEED_PX, window.height + 2 * WINDOW_BLEED_PX, { fit: 'cover' })
    .png()
    .toBuffer();
  await placeOnCanvas(covered, left, top, file);
}

const parkBackground = kokiPath('Ambienti', 'Parco', 'koki_sfondo_animali.jpg');
await coverWindow(sharp(parkBackground), windows.lid, '01_fondale.png');

const { data: parkPixels, info: parkInfo } = await sharp(parkBackground).png().toBuffer({ resolveWithObject: true });
const groundHeight = Math.round(parkInfo.height * GROUND_SOURCE_FRACTION);
const groundStrip = await sharp(parkPixels)
  .extract({ left: 0, top: parkInfo.height - groundHeight, width: parkInfo.width, height: groundHeight })
  .toBuffer();
await coverWindow(sharp(groundStrip), windows.base, '02_terreno.png');

await writeImage(sharp(kokiPath('valigia_vuota_mockup.png')).png(), resolve(OUTPUT_FOLDER, '03_valigia.png'));

const animalHeight = Math.round(CANVAS_SIZE * ANIMAL_HEIGHT_FRACTION);
const pawLine = Math.round(windows.base.top + windows.base.height * PAW_LINE_FRACTION);
const slotWidth = windows.base.width / ANIMAL_IDS.length;
for (const [index, animalId] of ANIMAL_IDS.entries()) {
  const sourceName = ANIMAL_SOURCE_NAMES[animalId];
  const { data: animal, info } = await sharp(kokiPath('animali', 'ritagli', `${sourceName}.png`))
    .resize({ height: animalHeight })
    .png()
    .toBuffer({ resolveWithObject: true });
  const left = Math.round(windows.base.left + slotWidth * (index + 0.5) - info.width / 2);
  await placeOnCanvas(animal, left, pawLine - animalHeight, `${String(index + 4).padStart(2, '0')}_${sourceName}.png`);
}
