import { HINT_FILE, HINT_SOURCE_CROP } from '../../src/scene/hint';
import { fromRgba, kokiPath, readRgba, writeImage } from './sharp-io';
import { keyWhite } from './white-keying';

const HINT_ASSET_WIDTH_PX = 300;
const WEBP_QUALITY = 85;

const hint = await readRgba(kokiPath('ditino.jpg'), HINT_SOURCE_CROP);
keyWhite(hint.rgba, hint.width, hint.height);
await writeImage(fromRgba(hint).resize({ width: HINT_ASSET_WIDTH_PX }).webp({ quality: WEBP_QUALITY }), `public/assets/${HINT_FILE}`);
