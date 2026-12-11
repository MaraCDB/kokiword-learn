import { describe, expect, it } from 'vitest';
import { prepareSamples, type PrepareOptions } from './prepare-pipeline';
import { applyFadeOut, applyFades, normalizePeak, trimSilence } from './signal';

const SAMPLE_RATE = 1000;

const DEFAULT_OPTIONS: PrepareOptions = {
  sampleRate: SAMPLE_RATE,
  startSeconds: 0,
  maxSeconds: 2,
  fadeOutSeconds: 0,
  repeat: 1,
  gapSeconds: 0,
  keepSilence: false,
};

function quietThenLoud(): Float32Array {
  const samples = new Float32Array(500);
  samples.fill(0.5, 200, 400);
  return samples;
}

describe('prepareSamples', () => {
  it('trims the silence around the sound by default', () => {
    expect(prepareSamples(quietThenLoud(), DEFAULT_OPTIONS)).toHaveLength(200);
  });

  it('keeps the whole cut, silence included, when keepSilence is set', () => {
    expect(prepareSamples(quietThenLoud(), { ...DEFAULT_OPTIONS, keepSilence: true })).toHaveLength(500);
  });

  it('gives the same samples as the original pipeline for the default options', () => {
    const decoded = quietThenLoud();
    const expected = applyFadeOut(normalizePeak(applyFades(trimSilence(decoded, SAMPLE_RATE), SAMPLE_RATE)), SAMPLE_RATE, 0);
    expect(prepareSamples(decoded, DEFAULT_OPTIONS)).toEqual(expected);
  });

  it('cuts by start and duration before trimming and repeats with the gap', () => {
    const prepared = prepareSamples(quietThenLoud(), { ...DEFAULT_OPTIONS, startSeconds: 0.1, durationSeconds: 0.4, keepSilence: true, repeat: 2, gapSeconds: 0.05 });
    expect(prepared).toHaveLength(400 + 50 + 400);
  });

  it('limits the length to maxSeconds', () => {
    expect(prepareSamples(quietThenLoud(), { ...DEFAULT_OPTIONS, keepSilence: true, maxSeconds: 0.3 })).toHaveLength(300);
  });
});
