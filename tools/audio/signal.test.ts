import { describe, expect, it } from 'vitest';
import { applyFadeOut, applyFades, normalizePeak, repeatWithGap, splitBySilence, synthesizeClack, synthesizePop, trimSilence, widenSegments } from './signal';

const SAMPLE_RATE = 44100;

function silence(seconds: number): Float32Array {
  return new Float32Array(Math.round(seconds * SAMPLE_RATE));
}

function burst(seconds: number, amplitude = 0.5): Float32Array {
  const samples = new Float32Array(Math.round(seconds * SAMPLE_RATE));
  for (let index = 0; index < samples.length; index++) {
    samples[index] = amplitude * Math.sin((2 * Math.PI * 440 * index) / SAMPLE_RATE);
  }
  return samples;
}

function concat(...parts: Float32Array[]): Float32Array {
  const joined = new Float32Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    joined.set(part, offset);
    offset += part.length;
  }
  return joined;
}

describe('splitBySilence', () => {
  it('finds three bursts separated by long silences', () => {
    const signal = concat(silence(0.5), burst(0.3), silence(0.8), burst(0.3), silence(0.8), burst(0.3), silence(0.5));
    const segments = splitBySilence(signal, SAMPLE_RATE);
    const padSamples = Math.round(0.05 * SAMPLE_RATE);
    const burstStarts = [0.5, 1.6, 2.7].map((seconds) => Math.round(seconds * SAMPLE_RATE));
    const burstLength = Math.round(0.3 * SAMPLE_RATE);
    expect(segments).toHaveLength(3);
    segments.forEach((segment, index) => {
      expect(Math.abs(segment.start - (burstStarts[index] - padSamples))).toBeLessThanOrEqual(padSamples);
      expect(Math.abs(segment.end - (burstStarts[index] + burstLength + padSamples))).toBeLessThanOrEqual(padSamples);
    });
  });

  it('does not split on pauses shorter than the minimum silence', () => {
    const signal = concat(silence(0.3), burst(0.3), silence(0.2), burst(0.3), silence(0.3));
    expect(splitBySilence(signal, SAMPLE_RATE)).toHaveLength(1);
  });

  it('returns no segments for a silent signal', () => {
    expect(splitBySilence(silence(1), SAMPLE_RATE)).toEqual([]);
  });
});

describe('widenSegments', () => {
  const toSamples = (milliseconds: number) => Math.round((milliseconds * SAMPLE_RATE) / 1000);
  const options = { leadMs: 100, tailMs: 200 };

  it('extends each segment by the lead and the tail', () => {
    const segments = [{ start: toSamples(1000), end: toSamples(1500) }];
    expect(widenSegments(segments, toSamples(3000), SAMPLE_RATE, options)).toEqual([
      { start: toSamples(900), end: toSamples(1700) },
    ]);
  });

  it('stays within the signal bounds', () => {
    const segments = [{ start: toSamples(50), end: toSamples(2900) }];
    expect(widenSegments(segments, toSamples(3000), SAMPLE_RATE, options)).toEqual([
      { start: 0, end: toSamples(3000) },
    ]);
  });

  it('does not cross into neighbouring segments', () => {
    const segments = [
      { start: toSamples(500), end: toSamples(1000) },
      { start: toSamples(1050), end: toSamples(1500) },
      { start: toSamples(1600), end: toSamples(2000) },
    ];
    const widened = widenSegments(segments, toSamples(5000), SAMPLE_RATE, options);
    expect(widened[0]).toEqual({ start: toSamples(400), end: toSamples(1050) });
    expect(widened[1]).toEqual({ start: toSamples(1000), end: toSamples(1600) });
    expect(widened[2]).toEqual({ start: toSamples(1500), end: toSamples(2200) });
  });
});

describe('trimSilence', () => {
  it('removes leading and trailing silence', () => {
    const trimmed = trimSilence(concat(silence(0.4), burst(0.3), silence(0.4)), SAMPLE_RATE);
    expect(trimmed.length).toBeGreaterThan(Math.round(0.29 * SAMPLE_RATE));
    expect(trimmed.length).toBeLessThanOrEqual(Math.round(0.3 * SAMPLE_RATE));
    expect(Math.abs(trimmed[0])).toBeGreaterThanOrEqual(0.0056);
  });
});

describe('normalizePeak', () => {
  it('scales the peak to the target', () => {
    const normalized = normalizePeak(burst(0.1, 0.2));
    expect(Math.max(...normalized.map(Math.abs))).toBeCloseTo(0.891, 3);
  });

  it('leaves a silent signal silent', () => {
    expect(Math.max(...normalizePeak(silence(0.1)))).toBe(0);
  });
});

describe('applyFades', () => {
  it('zeroes the first and the last sample without touching the input', () => {
    const input = burst(0.2);
    const faded = applyFades(input, SAMPLE_RATE);
    expect(Math.abs(faded[0])).toBe(0);
    expect(Math.abs(faded[faded.length - 1])).toBe(0);
    expect(input[input.length - 1]).not.toBe(0);
  });
});

describe('repeatWithGap', () => {
  it('returns identical samples when repeated once with no gap', () => {
    const input = burst(0.1);
    expect(repeatWithGap(input, 1, 0, SAMPLE_RATE)).toEqual(input);
  });

  it('puts a silent gap between the repeats', () => {
    const input = Float32Array.from({ length: 1000 }, (_, index) => index + 1);
    const repeated = repeatWithGap(input, 2, 0.08, SAMPLE_RATE);
    expect(repeated).toHaveLength(2000 + 3528);
    expect(repeated.subarray(0, 1000)).toEqual(input);
    expect(repeated.subarray(1000, 4528).every((sample) => sample === 0)).toBe(true);
    expect(repeated.subarray(repeated.length - 1000)).toEqual(input);
  });
});

describe('applyFadeOut', () => {
  it('returns an identical copy when the fade is zero seconds', () => {
    const input = burst(0.2);
    const faded = applyFadeOut(input, SAMPLE_RATE, 0);
    expect(faded).toEqual(input);
    expect(faded).not.toBe(input);
  });

  it('brings the last sample to about zero and leaves the samples before the fade untouched', () => {
    const input = burst(1);
    const fadeSamples = Math.round(0.25 * SAMPLE_RATE);
    const faded = applyFadeOut(input, SAMPLE_RATE, 0.25);
    expect(Math.abs(faded[faded.length - 1])).toBeLessThan(1e-6);
    expect(faded.subarray(0, input.length - fadeSamples)).toEqual(input.subarray(0, input.length - fadeSamples));
    expect(input[input.length - 1]).not.toBe(0);
  });

  it('follows the equal-power curve inside the fade', () => {
    const input = new Float32Array(1000).fill(1);
    const faded = applyFadeOut(input, 1000, 0.5);
    expect(faded[499]).toBe(1);
    expect(faded[500]).toBeCloseTo(Math.cos((1 / 500) * (Math.PI / 2)), 5);
    expect(faded[749]).toBeCloseTo(Math.cos((250 / 500) * (Math.PI / 2)), 5);
  });

  it('keeps the length and clamps a fade longer than the signal', () => {
    const input = burst(0.1);
    const faded = applyFadeOut(input, SAMPLE_RATE, 5);
    expect(faded.length).toBe(input.length);
    expect(Math.abs(faded[faded.length - 1])).toBeLessThan(1e-6);
  });
});

describe('synthesizePop', () => {
  it('lasts about 350 ms, stays within range and starts and ends silent', () => {
    const pop = synthesizePop(SAMPLE_RATE);
    expect(pop.length).toBe(Math.round(0.35 * SAMPLE_RATE));
    expect(pop.every((sample) => Math.abs(sample) <= 1)).toBe(true);
    expect(pop.some((sample) => Math.abs(sample) > 0.2)).toBe(true);
    expect(Math.abs(pop[0])).toBe(0);
    expect(Math.abs(pop[pop.length - 1])).toBeLessThan(0.001);
  });
});

describe('synthesizeClack', () => {
  function rms(samples: Float32Array, fromMs: number, toMs: number): number {
    const window = samples.slice(Math.round((fromMs * SAMPLE_RATE) / 1000), Math.round((toMs * SAMPLE_RATE) / 1000));
    return Math.sqrt(window.reduce((sum, sample) => sum + sample * sample, 0) / window.length);
  }

  it('lasts 160 ms and stays within range', () => {
    const clack = synthesizeClack(SAMPLE_RATE);
    expect(clack.length).toBe(Math.round(0.16 * SAMPLE_RATE));
    expect(clack.every((sample) => Math.abs(sample) <= 1)).toBe(true);
  });

  it('has two hits, at 0 ms and at 90 ms, with silence between them', () => {
    const clack = synthesizeClack(SAMPLE_RATE);
    expect(rms(clack, 0, 15)).toBeGreaterThan(0.05);
    expect(rms(clack, 90, 105)).toBeGreaterThan(0.05);
    expect(rms(clack, 30, 80)).toBeLessThan(0.01);
  });

  it('is identical on every run', () => {
    expect(synthesizeClack(SAMPLE_RATE)).toEqual(synthesizeClack(SAMPLE_RATE));
  });
});
