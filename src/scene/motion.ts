export interface Point {
  x: number;
  y: number;
}

const ARC_HEIGHT_PERCENT = 26;
const SHIFT_PER_STAGE_WIDTH = 0.018;
const VERTICAL_SHIFT_FACTOR = 0.5;
const TILT_RANGE_DEGREES = 30;
const TILT_RESTING_PITCH = 40;
const TILT_RATIO_SCALE = 0.5;
const RADIANS_PER_DEGREE = Math.PI / 180;

function clamp(value: number, limit: number): number {
  return Math.max(-limit, Math.min(limit, value));
}

/**
 * Position and scale of the leaping animal at `progress` (0..1), in percent of the stage.
 * The path eases out and rises along a sine arc.
 */
export function leapPosition(progress: number, start: Point, end: Point): Point & { scale: number } {
  const eased = 1 - (1 - progress) ** 3;
  const arc = Math.sin(progress * Math.PI) * ARC_HEIGHT_PERCENT;
  return {
    x: start.x + (end.x - start.x) * eased,
    y: start.y + (end.y - start.y) * eased - arc,
    scale: 0.5 + 0.5 * eased,
  };
}

/**
 * Parallax translation in screen pixels for a layer of the given depth.
 * `maxShiftPx` limits each axis to plus or minus that value; null means no limit.
 */
export function parallaxOffset(ratio: Point, depth: number, stageWidth: number, maxShiftPx: number | null): Point {
  const shift = stageWidth * SHIFT_PER_STAGE_WIDTH * depth;
  const x = ratio.x * shift;
  const y = ratio.y * shift * VERTICAL_SHIFT_FACTOR;
  return maxShiftPx === null ? { x, y } : { x: clamp(x, maxShiftPx), y: clamp(y, maxShiftPx) };
}

/**
 * Converts a device tilt (`deviceorientation` gamma and beta, degrees) into a parallax ratio
 * between -0.5 and 0.5 on each axis, in screen axes for the given screen angle (0, 90, 180, 270 or -90).
 * The tilt goes through the gravity direction, so the gamma wrap near plus or minus 90 does not jump.
 */
export function tiltToRatio(gamma: number, beta: number, screenAngle = 0): Point {
  const gammaRad = gamma * RADIANS_PER_DEGREE;
  const betaRad = beta * RADIANS_PER_DEGREE;
  const angleRad = screenAngle * RADIANS_PER_DEGREE;
  const upX = -Math.sin(gammaRad) * Math.cos(betaRad);
  const upY = Math.sin(betaRad);
  const upZ = Math.cos(gammaRad) * Math.cos(betaRad);
  const screenUpX = upX * Math.cos(angleRad) - upY * Math.sin(angleRad);
  const screenUpY = upX * Math.sin(angleRad) + upY * Math.cos(angleRad);
  const roll = Math.asin(clamp(-screenUpX, 1)) / RADIANS_PER_DEGREE;
  const pitch = Math.atan2(screenUpY, upZ) / RADIANS_PER_DEGREE;
  return {
    x: clamp(roll / TILT_RANGE_DEGREES, 1) * TILT_RATIO_SCALE,
    y: clamp((pitch - TILT_RESTING_PITCH) / TILT_RANGE_DEGREES, 1) * TILT_RATIO_SCALE,
  };
}
