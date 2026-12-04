import type { Tint } from '../../src/content/numbers';
import type { NumberPiece } from '../../src/scene/number-geometry';

export interface PieceSource {
  file: '1.jpg' | '2.jpg' | '3.jpg' | '4.jpg' | '5.jpg';
  x: number;
  y: number;
  w: number;
  h: number;
}

export const PIECE_SOURCES: Record<NumberPiece, PieceSource> = {
  head: { file: '1.jpg', x: 285, y: 228, w: 455, h: 512 },
  headOpen: { file: '2.jpg', x: 285, y: 228, w: 455, h: 512 },
  cube: { file: '3.jpg', x: 285, y: 290, w: 455, h: 452 },
  arm: { file: '4.jpg', x: 425, y: 230, w: 175, h: 570 },
  legL: { file: '5.jpg', x: 345, y: 230, w: 137, h: 615 },
  legR: { file: '5.jpg', x: 540, y: 230, w: 140, h: 615 },
  peg: { file: '1.jpg', x: 425, y: 226, w: 175, h: 66 },
};

const OPAQUE_MAGENTA = 115;
const TRANSPARENT_MAGENTA = 175;
const PURPLE_HUE_MIN = 250;
const PURPLE_HUE_MAX = 325;
const PURPLE_HUE_CENTRE = 282;
const PURPLE_MIN_SATURATION = 0.12;
const SOURCE_SATURATION = 0.38;
const SOURCE_LIGHTNESS = 0.51;
const HUE_SPREAD = 0.5;

function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(high, value));
}

function rgbToHsl(red: number, green: number, blue: number): [number, number, number] {
  const r = red / 255;
  const g = green / 255;
  const b = blue / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  if (max === min) return [0, 0, lightness];
  const delta = max - min;
  const saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  const sector = max === r ? (g - b) / delta + (g < b ? 6 : 0) : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  return [sector * 60, saturation, lightness];
}

function hslToRgb(hue: number, saturation: number, lightness: number): [number, number, number] {
  const sector = (offset: number) => (offset + hue / 30) % 12;
  const chroma = saturation * Math.min(lightness, 1 - lightness);
  const channel = (offset: number) =>
    (lightness - chroma * Math.max(-1, Math.min(sector(offset) - 3, Math.min(9 - sector(offset), 1)))) * 255;
  return [channel(0), channel(8), channel(4)];
}

/**
 * Turns the magenta backdrop of a piece sheet into transparency with a soft edge (opaque up to magenta 115, clear from 175) and removes the magenta spill from the half-transparent pixels. It is a second keyer beside `keyMagenta` because the approved mockup look depends on these thresholds. Returns a new array.
 */
export function keyMagentaSoft(rgba: Uint8Array): Uint8Array {
  const keyed = new Uint8Array(rgba);
  for (let index = 0; index < keyed.length; index += 4) {
    const red = keyed[index];
    const green = keyed[index + 1];
    const blue = keyed[index + 2];
    const magenta = Math.min(red, blue) - green;
    const alpha =
      magenta >= TRANSPARENT_MAGENTA
        ? 0
        : magenta <= OPAQUE_MAGENTA
          ? 1
          : (TRANSPARENT_MAGENTA - magenta) / (TRANSPARENT_MAGENTA - OPAQUE_MAGENTA);
    if (alpha > 0 && alpha < 1) {
      keyed[index] = Math.round(green + (red - green) * alpha);
      keyed[index + 2] = Math.round(green + (blue - green) * alpha);
    }
    keyed[index + 3] = Math.round(alpha * 255);
  }
  return keyed;
}

/**
 * Moves the purple pixels of a piece to the given tint, keeping their relative hue, saturation and lightness; other colours and fully transparent pixels stay. A null tint returns an unchanged copy.
 */
export function recolorPurple(rgba: Uint8Array, tint: Tint | null): Uint8Array {
  const recolored = new Uint8Array(rgba);
  if (!tint) return recolored;
  for (let index = 0; index < recolored.length; index += 4) {
    if (recolored[index + 3] === 0) continue;
    const [hue, saturation, lightness] = rgbToHsl(recolored[index], recolored[index + 1], recolored[index + 2]);
    if (hue <= PURPLE_HUE_MIN || hue >= PURPLE_HUE_MAX || saturation <= PURPLE_MIN_SATURATION) continue;
    const [red, green, blue] = hslToRgb(
      (tint.h + (hue - PURPLE_HUE_CENTRE) * HUE_SPREAD + 360) % 360,
      clamp((saturation * tint.s) / SOURCE_SATURATION, 0, 1),
      clamp(lightness + tint.l - SOURCE_LIGHTNESS, 0, 1),
    );
    recolored[index] = Math.round(red);
    recolored[index + 1] = Math.round(green);
    recolored[index + 2] = Math.round(blue);
  }
  return recolored;
}
