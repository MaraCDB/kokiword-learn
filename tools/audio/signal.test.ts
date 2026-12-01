import { describe, expect, it } from 'vitest';
import { applyFades, normalizePeak, splitBySilence, trimSilence } from './signal';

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
