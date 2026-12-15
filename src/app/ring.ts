export const MOMENTUM_MS = 250;
export const MAX_GLIDE_SLOTS = 3;

/**
 * Wraps a value into the range [0, count), handling negative values.
 */
export function wrapIndex(value: number, count: number): number {
  return ((value % count) + count) % count;
}

/**
 * Signed distance from the centre position to the given index on the shortest path around the ring.
 * Returns a value in [-count/2, count/2).
 */
export function ringOffset(index: number, position: number, count: number): number {
  return ((((index - position) % count) + count + count / 2) % count) - count / 2;
}

/**
 * Index nearest to the given position, wrapped into [0, count).
 */
export function nearestIndex(position: number, count: number): number {
  return wrapIndex(Math.round(position), count);
}

/**
 * Position where momentum stops after gliding, given velocity in suitcases/ms.
 * Glide distance is clamped to ±MAX_GLIDE_SLOTS.
 */
export function projectRest(position: number, velocity: number): number {
  const distance = velocity * MOMENTUM_MS;
  const clamped = Math.max(-MAX_GLIDE_SLOTS, Math.min(MAX_GLIDE_SLOTS, distance));
  return Math.round(position + clamped);
}

/**
 * Cubic ease-out function: 1 - (1 - progress)^3.
 */
export function easeOutCubic(progress: number): number {
  return 1 - Math.pow(1 - progress, 3);
}
