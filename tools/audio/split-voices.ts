import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { LANGUAGE_CODES, isLanguageCode } from '../../src/content/languages';
import { VOICE_SETS } from '../../recorder/voices';
import { clipUrl } from '../../src/audio/clips';
import { decodeToMono, encodeMp3 } from './ffmpeg';
import { applyFades, normalizePeak, splitBySilence, widenSegments } from './signal';
import { isVoiceSet, voiceClipIds } from './voice-clips';

const SAMPLE_RATE = 44100;
const BITRATE_KBPS = 64;
const LEAD_MS = 250;
const TAIL_MS = 450;

const { positionals, values } = parseArgs({ allowPositionals: true, options: { set: { type: 'string', default: 'animals' } } });
const [recordingPath, language] = positionals;

if (!recordingPath || !language || !isLanguageCode(language) || !isVoiceSet(values.set)) {
  console.error(`Usage: voices:split -- <recording> <${LANGUAGE_CODES.join('|')}> [--set ${VOICE_SETS.join('|')}]`);
  process.exit(1);
}

const clipIds = voiceClipIds(values.set, language);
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
console.log(`Wrote ${clipIds.length} clips for ${language}.`);
