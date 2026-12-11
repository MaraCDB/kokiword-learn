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
