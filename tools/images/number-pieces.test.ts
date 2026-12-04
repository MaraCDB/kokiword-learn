import { describe, expect, it } from 'vitest';
import { NUMBER_TINTS } from '../../src/content/numbers';
import type { NumberPiece } from '../../src/scene/number-geometry';
import { keyMagentaSoft, PIECE_SOURCES, recolorPurple } from './number-pieces';

function hueOf(red: number, green: number, blue: number): number {
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  const sector =
    max === red ? (green - blue) / delta + (green < blue ? 6 : 0) : max === green ? (blue - red) / delta + 2 : (red - green) / delta + 4;
  return sector * 60;
}

describe('keyMagentaSoft', () => {
  it('clears pure magenta', () => {
    expect(keyMagentaSoft(new Uint8Array([255, 0, 255, 255]))[3]).toBe(0);
  });

  it('keeps a purple pixel opaque and unchanged', () => {
    expect([...keyMagentaSoft(new Uint8Array([200, 100, 200, 255]))]).toEqual([200, 100, 200, 255]);
  });

  it('makes an edge pixel half transparent and removes the spill', () => {
    const keyed = keyMagentaSoft(new Uint8Array([200, 55, 200, 255]));
    expect(Math.abs(keyed[3] - 128)).toBeLessThanOrEqual(1);
    expect(keyed[0]).toBeLessThan(200);
    expect(keyed[2]).toBeLessThan(200);
    expect(keyed[0]).toBe(keyed[2]);
  });

  it('does not change its input', () => {
    const source = new Uint8Array([255, 0, 255, 255]);
    keyMagentaSoft(source);
    expect([...source]).toEqual([255, 0, 255, 255]);
  });
});

describe('recolorPurple', () => {
  const purple = new Uint8Array([149, 83, 178, 255]);

  it('moves a purple pixel to the tint hue', () => {
    const recolored = recolorPurple(purple, NUMBER_TINTS.n1);
    expect(Math.abs(hueOf(recolored[0], recolored[1], recolored[2]) - 48)).toBeLessThanOrEqual(1);
    expect(recolored[3]).toBe(255);
  });

  it('leaves green, white and transparent pixels alone', () => {
    const others = new Uint8Array([0, 200, 0, 255, 255, 255, 255, 255, 149, 83, 178, 0]);
    expect([...recolorPurple(others, NUMBER_TINTS.n1)]).toEqual([...others]);
  });

  it('returns an unchanged copy without a tint', () => {
    const recolored = recolorPurple(purple, null);
    expect(recolored).not.toBe(purple);
    expect([...recolored]).toEqual([...purple]);
  });
});

describe('PIECE_SOURCES', () => {
  const pieces: NumberPiece[] = ['head', 'headOpen', 'cube', 'arm', 'legL', 'legR', 'peg'];

  it.each(pieces)('has a rectangle inside the 1024 sheet for %s', (piece) => {
    const { x, y, w, h } = PIECE_SOURCES[piece];
    expect(x).toBeGreaterThanOrEqual(0);
    expect(y).toBeGreaterThanOrEqual(0);
    expect(x + w).toBeLessThanOrEqual(1024);
    expect(y + h).toBeLessThanOrEqual(1024);
  });

  it('maps the sheets as in the mockup', () => {
    expect(PIECE_SOURCES.head.file).toBe('1.jpg');
    expect(PIECE_SOURCES.headOpen.file).toBe('2.jpg');
    expect(PIECE_SOURCES.cube.file).toBe('3.jpg');
    expect(PIECE_SOURCES.arm.file).toBe('4.jpg');
    expect(PIECE_SOURCES.legL.file).toBe('5.jpg');
    expect(PIECE_SOURCES.legR.file).toBe('5.jpg');
    expect(PIECE_SOURCES.peg.file).toBe('1.jpg');
  });
});
