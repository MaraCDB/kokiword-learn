import { resolve } from 'node:path';
import type { AnimalId } from '../../src/content/animals';
import { ALL_CLIP_IDS, clipUrl, type ClipId } from '../../src/audio/clips';
import { encodeMp3 } from './ffmpeg';
import { applyFades } from './signal';

const SAMPLE_RATE = 44100;
const BITRATE_KBPS = 32;
const AMPLITUDE = 0.4;
const WELCOME_FREQUENCY_HZ = 523;
const ANIMAL_FREQUENCY_HZ: Record<AnimalId, number> = { cat: 880, dog: 220, cow: 110, horse: 330, bird: 1320 };

function placeholderSpec(id: ClipId): { frequencyHz: number; seconds: number } {
  if (id === 'pop') return { frequencyHz: 660, seconds: 0.12 };
  if (id.startsWith('welcome/')) return { frequencyHz: WELCOME_FREQUENCY_HZ, seconds: 0.6 };
  const animal = id.slice(id.lastIndexOf('/') + 1) as AnimalId;
  return { frequencyHz: ANIMAL_FREQUENCY_HZ[animal], seconds: id.startsWith('sound/') ? 0.5 : 0.3 };
}

function sine(frequencyHz: number, seconds: number): Float32Array {
  const samples = new Float32Array(Math.round(seconds * SAMPLE_RATE));
  for (let index = 0; index < samples.length; index++) {
    samples[index] = AMPLITUDE * Math.sin((2 * Math.PI * frequencyHz * index) / SAMPLE_RATE);
  }
  return samples;
}

for (const id of ALL_CLIP_IDS) {
  const { frequencyHz, seconds } = placeholderSpec(id);
  const outputPath = resolve('public', clipUrl(id, ''));
  await encodeMp3(applyFades(sine(frequencyHz, seconds), SAMPLE_RATE), SAMPLE_RATE, outputPath, BITRATE_KBPS);
}
console.log(`Wrote ${ALL_CLIP_IDS.length} placeholder clips.`);
