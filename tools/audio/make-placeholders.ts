import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { AnimalId } from '../../src/content/animals';
import { ALL_CLIP_IDS, clipUrl, type ClipId } from '../../src/audio/clips';
import { isSceneAnimalId, type SceneAnimalId } from '../../src/content/characters';
import type { ForestAnimalId } from '../../src/content/forest-animals';
import type { SeaAnimalId } from '../../src/content/sea-animals';
import { NUMBER_IDS, numberValue } from '../../src/content/numbers';
import { encodeMp3 } from './ffmpeg';
import { applyFades } from './signal';

const SAMPLE_RATE = 44100;
const BITRATE_KBPS = 32;
const AMPLITUDE = 0.4;
const WELCOME_FREQUENCY_HZ = 523;
const NUMBER_BASE_FREQUENCY_HZ = 200;
const NUMBER_STEP_FREQUENCY_HZ = 60;
const PARK_ANIMAL_FREQUENCY_HZ: Record<AnimalId, number> = { cat: 880, dog: 220, cow: 110, horse: 330, bird: 1320 };
const FOREST_ANIMAL_FREQUENCY_HZ: Record<ForestAnimalId, number> = { owl: 349, wolf: 247, frog: 415, cricket: 932, snake: 277 };
const SEA_ANIMAL_FREQUENCY_HZ: Record<SeaAnimalId, number> = { fish: 587, dolphin: 1175, whale: 147, crab: 698, starfish: 784 };
const ANIMAL_FREQUENCY_HZ: Record<SceneAnimalId, number> = { ...PARK_ANIMAL_FREQUENCY_HZ, ...FOREST_ANIMAL_FREQUENCY_HZ, ...SEA_ANIMAL_FREQUENCY_HZ };

function placeholderSpec(id: ClipId): { frequencyHz: number; seconds: number } {
  if (id === 'pop') return { frequencyHz: 660, seconds: 0.12 };
  if (id === 'clack') return { frequencyHz: 440, seconds: 0.12 };
  if (id === 'cheer') return { frequencyHz: WELCOME_FREQUENCY_HZ, seconds: 1.2 };
  if (id.startsWith('welcome/') || id.startsWith('language/')) return { frequencyHz: WELCOME_FREQUENCY_HZ, seconds: 0.6 };
  if (id.startsWith('quiz/')) return { frequencyHz: WELCOME_FREQUENCY_HZ, seconds: 1.2 };
  const character = id.slice(id.lastIndexOf('/') + 1);
  const number = NUMBER_IDS.find((numberId) => numberId === character);
  if (number) return { frequencyHz: NUMBER_BASE_FREQUENCY_HZ + NUMBER_STEP_FREQUENCY_HZ * numberValue(number), seconds: 0.3 };
  if (!isSceneAnimalId(character)) throw new Error(`No placeholder for clip ${id}`);
  return { frequencyHz: ANIMAL_FREQUENCY_HZ[character], seconds: id.startsWith('sound/') ? 0.5 : 0.3 };
}

function sine(frequencyHz: number, seconds: number): Float32Array {
  const samples = new Float32Array(Math.round(seconds * SAMPLE_RATE));
  for (let index = 0; index < samples.length; index++) {
    samples[index] = AMPLITUDE * Math.sin((2 * Math.PI * frequencyHz * index) / SAMPLE_RATE);
  }
  return samples;
}

let written = 0;
for (const id of ALL_CLIP_IDS) {
  const outputPath = resolve('public', clipUrl(id, ''));
  if (existsSync(outputPath)) continue;
  const { frequencyHz, seconds } = placeholderSpec(id);
  await encodeMp3(applyFades(sine(frequencyHz, seconds), SAMPLE_RATE), SAMPLE_RATE, outputPath, BITRATE_KBPS);
  written++;
}
console.log(`Wrote ${written} placeholder clips, kept ${ALL_CLIP_IDS.length - written} existing.`);
