import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { ANIMAL_IDS } from '../../src/content/animals';
import { isSceneAnimalId } from '../../src/content/characters';
import { FOREST_ANIMAL_IDS } from '../../src/content/forest-animals';
import { SEA_ANIMAL_IDS } from '../../src/content/sea-animals';
import { clipUrl } from '../../src/audio/clips';
import { decodeToMono, encodeMp3 } from './ffmpeg';
import { buildLoudnessFilter, prepareSamples } from './prepare-pipeline';

const SAMPLE_RATE = 44100;
const BITRATE_KBPS = 96;
const DEFAULT_MAX_SECONDS = 2;

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    start: { type: 'string', default: '0' },
    duration: { type: 'string' },
    max: { type: 'string', default: String(DEFAULT_MAX_SECONDS) },
    'fade-out': { type: 'string', default: '0' },
    repeat: { type: 'string', default: '1' },
    gap: { type: 'string', default: '0' },
    'keep-silence': { type: 'boolean', default: false },
    'gain-db': { type: 'string' },
    limit: { type: 'string' },
  },
});
const [inputPath, animal] = positionals;

if (!inputPath || !animal || (animal !== 'cheer' && !isSceneAnimalId(animal))) {
  console.error(`Usage: sound:prepare -- <input> <${[...ANIMAL_IDS, ...FOREST_ANIMAL_IDS, ...SEA_ANIMAL_IDS, 'cheer'].join('|')}> [--start s] [--duration s] [--max s] [--fade-out s] [--repeat n] [--gap s] [--keep-silence] [--gain-db n] [--limit x]`);
  process.exit(1);
}

const decoded = await decodeToMono(inputPath, SAMPLE_RATE);
const prepared = prepareSamples(decoded, {
  sampleRate: SAMPLE_RATE,
  startSeconds: Number(values.start),
  durationSeconds: values.duration ? Number(values.duration) : undefined,
  maxSeconds: Number(values.max),
  fadeOutSeconds: Number(values['fade-out']),
  repeat: Number(values.repeat),
  gapSeconds: Number(values.gap),
  keepSilence: values['keep-silence'],
});
const outputPath = resolve('public', clipUrl(animal === 'cheer' ? 'cheer' : `sound/${animal}`, ''));
const loudnessFilter = buildLoudnessFilter({
  gainDb: values['gain-db'] === undefined ? undefined : Number(values['gain-db']),
  limit: values.limit === undefined ? undefined : Number(values.limit),
});
await encodeMp3(prepared, SAMPLE_RATE, outputPath, BITRATE_KBPS, loudnessFilter);
console.log(`Wrote ${outputPath} (${(prepared.length / SAMPLE_RATE).toFixed(2)} s)`);
