export interface Segment {
  start: number;
  end: number;
}

const DEFAULT_THRESHOLD = 0.0056;
const DEFAULT_TARGET_PEAK = 0.891;

/** Finds the sounding stretches of a signal; silences shorter than `minSilenceMs` do not split. Ends are exclusive and padded by `padMs`. */
export function splitBySilence(
  samples: Float32Array,
  sampleRate: number,
  { threshold = DEFAULT_THRESHOLD, minSilenceMs = 500, padMs = 50 } = {},
): Segment[] {
  const minSilenceSamples = Math.round((minSilenceMs * sampleRate) / 1000);
  const padSamples = Math.round((padMs * sampleRate) / 1000);
  const segments: Segment[] = [];
  let start = -1;
  let lastLoud = -1;

  const closeSegment = () =>
    segments.push({
      start: Math.max(0, start - padSamples),
      end: Math.min(samples.length, lastLoud + 1 + padSamples),
    });

  for (let index = 0; index < samples.length; index++) {
    if (Math.abs(samples[index]) < threshold) continue;
    if (start >= 0 && index - lastLoud - 1 >= minSilenceSamples) {
      closeSegment();
      start = -1;
    }
    if (start < 0) start = index;
    lastLoud = index;
  }
  if (start >= 0) closeSegment();
  return segments;
}

/** Extends each segment by `leadMs` before and `tailMs` after, without crossing the original end of the previous segment, the original start of the next one, or the signal bounds. */
export function widenSegments(
  segments: Segment[],
  totalSamples: number,
  sampleRate: number,
  { leadMs, tailMs }: { leadMs: number; tailMs: number },
): Segment[] {
  const leadSamples = Math.round((leadMs * sampleRate) / 1000);
  const tailSamples = Math.round((tailMs * sampleRate) / 1000);
  return segments.map((segment, index) => ({
    start: Math.max(index > 0 ? segments[index - 1].end : 0, segment.start - leadSamples),
    end: Math.min(index + 1 < segments.length ? segments[index + 1].start : totalSamples, segment.end + tailSamples),
  }));
}

/** Removes the silence before the first and after the last sample at or above the threshold. */
export function trimSilence(samples: Float32Array, _sampleRate: number, threshold = DEFAULT_THRESHOLD): Float32Array {
  const first = samples.findIndex((sample) => Math.abs(sample) >= threshold);
  if (first < 0) return new Float32Array(0);
  const last = samples.findLastIndex((sample) => Math.abs(sample) >= threshold);
  return samples.slice(first, last + 1);
}

/** Plays the signal `repeat` times in a row, with `gapSeconds` of silence between one play and the next. */
export function repeatWithGap(samples: Float32Array, repeat: number, gapSeconds: number, sampleRate: number): Float32Array {
  const gapSamples = Math.round(gapSeconds * sampleRate);
  const stride = samples.length + gapSamples;
  const repeated = new Float32Array(stride * repeat - gapSamples);
  for (let index = 0; index < repeat; index++) repeated.set(samples, index * stride);
  return repeated;
}

/** Scales the signal so that its absolute peak equals `targetPeak`; a silent signal stays silent. */
export function normalizePeak(samples: Float32Array, targetPeak = DEFAULT_TARGET_PEAK): Float32Array {
  const peak = samples.reduce((highest, sample) => Math.max(highest, Math.abs(sample)), 0);
  if (peak === 0) return samples.slice();
  const gain = targetPeak / peak;
  return samples.map((sample) => sample * gain);
}

/** Applies linear fade-in and fade-out so that the first and last samples are zero. */
export function applyFades(samples: Float32Array, sampleRate: number, fadeMs = 20): Float32Array {
  const faded = samples.slice();
  const fadeLength = Math.min(Math.round((fadeMs * sampleRate) / 1000), Math.floor(samples.length / 2));
  for (let index = 0; index < fadeLength; index++) {
    const gain = index / fadeLength;
    faded[index] *= gain;
    faded[faded.length - 1 - index] *= gain;
  }
  return faded;
}

/** Returns a copy whose last `seconds` fade to silence along an equal-power (cosine) curve; the fade is clamped to the signal length. */
export function applyFadeOut(samples: Float32Array, sampleRate: number, seconds: number): Float32Array {
  const faded = samples.slice();
  const fadeLength = Math.min(Math.round(seconds * sampleRate), samples.length);
  for (let index = 0; index < fadeLength; index++) {
    faded[faded.length - fadeLength + index] *= Math.cos(((index + 1) / fadeLength) * (Math.PI / 2));
  }
  return faded;
}

/**
 * Synthesizes a soft bubble pop: a short sine whose pitch glides upward, with a quick
 * fade-in and an exponential decay, plus a quiet octave for warmth.
 */
export function synthesizePop(sampleRate: number, seconds = 0.35): Float32Array {
  const samples = new Float32Array(Math.round(seconds * sampleRate));
  const startHz = 280;
  const endHz = 760;
  const glideSeconds = 0.16;
  const attackSeconds = 0.004;
  const decaySeconds = 0.09;
  const tailSeconds = 0.06;
  let phase = 0;
  for (let index = 0; index < samples.length; index++) {
    const time = index / sampleRate;
    const glide = Math.min(time / glideSeconds, 1);
    phase += (2 * Math.PI * (startHz + (endHz - startHz) * glide)) / sampleRate;
    const attack = Math.min(time / attackSeconds, 1);
    const tail = Math.min((seconds - time) / tailSeconds, 1);
    const envelope = attack * tail * Math.exp(-time / decaySeconds);
    samples[index] = 0.6 * envelope * (Math.sin(phase) + 0.25 * Math.sin(2 * phase));
  }
  return samples;
}

const CLACK_SECONDS = 0.16;
const CLACK_ATTACK_SECONDS = 0.0003;
const CLACK_HITS = [
  { startSeconds: 0, amplitude: 0.9, smoothing: 0.5, decaySeconds: 0.006 },
  { startSeconds: 0.09, amplitude: 0.8, smoothing: 0.3, decaySeconds: 0.006 },
];

/**
 * Synthesizes a wooden clack: two hits of low-passed noise with an exponential decay,
 * the first at 0 ms and the second, duller and lower, at 90 ms. The noise is seeded, so the result is always the same.
 */
export function synthesizeClack(sampleRate: number): Float32Array {
  const samples = new Float32Array(Math.round(CLACK_SECONDS * sampleRate));
  let seed = 12345;
  const nextNoise = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };
  for (const { startSeconds, amplitude, smoothing, decaySeconds } of CLACK_HITS) {
    let filtered = 0;
    for (let index = Math.round(startSeconds * sampleRate); index < samples.length; index++) {
      const time = index / sampleRate - startSeconds;
      filtered += smoothing * (nextNoise() - filtered);
      const attack = Math.min(time / CLACK_ATTACK_SECONDS, 1);
      samples[index] += amplitude * attack * Math.exp(-time / decaySeconds) * filtered;
    }
  }
  return samples;
}
