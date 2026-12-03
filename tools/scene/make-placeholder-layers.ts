import { resolve } from 'node:path';
import sharp from 'sharp';
import windows from '../../src/scene/windows.json' with { type: 'json' };
import { kokiPath, writeImage } from '../images/sharp-io';
import { coverWindow, writeAnimalLayers } from './canvas-layers';

const GROUND_SOURCE_FRACTION = 0.35;
const OUTPUT_FOLDER = resolve('assets-src/parco-placeholder');

const parkBackground = kokiPath('Ambienti', 'Parco', 'koki_sfondo_animali.jpg');
await coverWindow(sharp(parkBackground), windows.lid, resolve(OUTPUT_FOLDER, '01_fondale.png'));

const { data: parkPixels, info: parkInfo } = await sharp(parkBackground).png().toBuffer({ resolveWithObject: true });
const groundHeight = Math.round(parkInfo.height * GROUND_SOURCE_FRACTION);
const groundStrip = await sharp(parkPixels)
  .extract({ left: 0, top: parkInfo.height - groundHeight, width: parkInfo.width, height: groundHeight })
  .toBuffer();
await coverWindow(sharp(groundStrip), windows.base, resolve(OUTPUT_FOLDER, '02_terreno.png'));

await writeImage(sharp(kokiPath('valigia_vuota_mockup.png')).png(), resolve(OUTPUT_FOLDER, '03_valigia.png'));

await writeAnimalLayers(OUTPUT_FOLDER, 4);
