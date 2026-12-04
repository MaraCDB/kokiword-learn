import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { ANIMAL_IDS } from '../../src/content/animals';
import { LANGUAGE_CODES, type LanguageCode } from '../../src/content/languages';
import { NUMBER_IDS } from '../../src/content/numbers';
import { clipUrl, type ClipId } from '../../src/audio/clips';
import { decodeToMono, encodeMp3 } from './ffmpeg';
import { applyFades, normalizePeak, splitBySilence, widenSegments } from './signal';

const SAMPLE_RATE = 44100;
const BITRATE_KBPS = 64;
const LEAD_MS = 250;
const TAIL_MS = 450;

const { positionals, values } = parseArgs({ allowPositionals: true, options: { set: { type: 'string', default: 'animals' } } });
const [recordingPath, language] = positionals;

if (!recordingPath || !LANGUAGE_CODES.includes(language as LanguageCode) || !['animals', 'numbers'].includes(values.set)) {
  console.error(`Usage: voices:split -- <recording> <${LANGUAGE_CODES.join('|')}> [--set animals|numbers]`);
  process.exit(1);
}

const languageCode = language as LanguageCode;
const clipIds: ClipId[] =
  values.set === 'numbers'
    ? NUMBER_IDS.map((numberId): ClipId => `name/${languageCode}/${numberId}`)
    : [
        `welcome/${languageCode}`,
        ...ANIMAL_IDS.map((animal): ClipId => `name/${languageCode}/${animal}`),
      ];
const samples = await decodeToMono(recordingPath, SAMPLE_RATE);
const segments = widenSegments(splitBySilence(samples, SAMPLE_RATE, { padMs: 0 }), samples.length, SAMPLE_RATE, {
  leadMs: LEAD_MS,
  tailMs: TAIL_MS,
});

if (segments.length !== clipIds.length) {
  console.error(`Found ${segments.length} segments, expected ${clipIds.length}.`);
  process.exit(1);
}

for (const [index, id] of clipIds.entries()) {
  const { start, end } = segments[index];
  await encodeMp3(
    applyFades(normalizePeak(samples.slice(start, end)), SAMPLE_RATE),
    SAMPLE_RATE,
    resolve('public', clipUrl(id, '')),
    BITRATE_KBPS,
  );
}
console.log(`Wrote ${clipIds.length} clips for ${languageCode}.`);
