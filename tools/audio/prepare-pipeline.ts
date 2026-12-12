import { applyFadeOut, applyFades, normalizePeak, repeatWithGap, trimSilence } from './signal';

export interface PrepareOptions {
  sampleRate: number;
  startSeconds: number;
  durationSeconds?: number;
  maxSeconds: number;
  fadeOutSeconds: number;
  repeat: number;
  gapSeconds: number;
  keepSilence: boolean;
}

/** Cuts, optionally trims the silence, repeats, limits the length, fades and normalizes decoded mono samples. */
export function prepareSamples(decoded: Float32Array, options: PrepareOptions): Float32Array {
  const { sampleRate, startSeconds, durationSeconds, maxSeconds, fadeOutSeconds, repeat, gapSeconds, keepSilence } = options;
  const startIndex = Math.round(startSeconds * sampleRate);
  const endIndex = durationSeconds === undefined ? decoded.length : startIndex + Math.round(durationSeconds * sampleRate);
  const cut = decoded.subarray(startIndex, endIndex);
  const cutAndTrimmed = keepSilence ? cut : trimSilence(cut, sampleRate);
  const limited = repeatWithGap(cutAndTrimmed, repeat, gapSeconds, sampleRate).subarray(0, Math.round(maxSeconds * sampleRate));
  return applyFadeOut(normalizePeak(applyFades(limited, sampleRate)), sampleRate, fadeOutSeconds);
}

const DEFAULT_LIMIT = 0.7;

export interface LoudnessOptions {
  gainDb?: number;
  limit?: number;
}

/**
 * Builds the ffmpeg audio filter that raises the level by gainDb and then caps the peaks with a fast limiter, or
 * undefined when neither option is set. The limit is a linear ceiling in (0, 1]; with a gain and no limit it is 0.7.
 * Throws on a non-finite gain or a limit outside (0, 1].
 */
export function buildLoudnessFilter({ gainDb, limit }: LoudnessOptions): string | undefined {
  if (gainDb !== undefined && !Number.isFinite(gainDb)) throw new Error(`Invalid --gain-db: ${gainDb}`);
  if (limit !== undefined && !(limit > 0 && limit <= 1)) throw new Error(`Invalid --limit: ${limit} (expected a number above 0 and at most 1)`);
  if (gainDb === undefined && limit === undefined) return undefined;
  const limiter = `alimiter=limit=${limit ?? DEFAULT_LIMIT}:attack=1:release=12:level=0`;
  return gainDb === undefined ? limiter : `volume=${gainDb}dB,${limiter}`;
}
