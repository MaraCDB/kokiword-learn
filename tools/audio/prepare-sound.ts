import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { ANIMAL_IDS } from '../../src/content/animals';
import { isSceneAnimalId } from '../../src/content/characters';
import { FOREST_ANIMAL_IDS } from '../../src/content/forest-animals';
import { clipUrl } from '../../src/audio/clips';
import { decodeToMono, encodeMp3 } from './ffmpeg';
import { applyFades, normalizePeak, trimSilence } from './signal';

const SAMPLE_RATE = 44100;
const BITRATE_KBPS = 96;
const MAX_SECONDS = 2;

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { start: { type: 'string', default: '0' }, duration: { type: 'string' } },
});
const [inputPath, animal] = positionals;

if (!inputPath || !animal || !isSceneAnimalId(animal)) {
  console.error(`Usage: sound:prepare -- <input> <${[...ANIMAL_IDS, ...FOREST_ANIMAL_IDS].join('|')}> [--start s] [--duration s]`);
  process.exit(1);
}

const decoded = await decodeToMono(inputPath, SAMPLE_RATE);
const startIndex = Math.round(Number(values.start) * SAMPLE_RATE);
const endIndex = values.duration ? startIndex + Math.round(Number(values.duration) * SAMPLE_RATE) : decoded.length;
const trimmed = trimSilence(decoded.subarray(startIndex, endIndex), SAMPLE_RATE).subarray(0, MAX_SECONDS * SAMPLE_RATE);
const prepared = normalizePeak(applyFades(trimmed, SAMPLE_RATE));
const outputPath = resolve('public', clipUrl(`sound/${animal}`, ''));
await encodeMp3(prepared, SAMPLE_RATE, outputPath, BITRATE_KBPS);
console.log(`Wrote ${outputPath} (${(prepared.length / SAMPLE_RATE).toFixed(2)} s)`);
