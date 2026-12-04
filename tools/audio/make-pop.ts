import { resolve } from 'node:path';
import { clipUrl } from '../../src/audio/clips';
import { encodeMp3 } from './ffmpeg';
import { normalizePeak, synthesizePop } from './signal';

const SAMPLE_RATE = 44100;
const BITRATE_KBPS = 96;
const TARGET_PEAK = 0.6;

const outputPath = resolve('public', clipUrl('pop', ''));
await encodeMp3(normalizePeak(synthesizePop(SAMPLE_RATE), TARGET_PEAK), SAMPLE_RATE, outputPath, BITRATE_KBPS);
console.log(`Wrote ${outputPath}`);
