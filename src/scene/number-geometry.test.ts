import { describe, expect, it } from 'vitest';
import { ARM_OUT, CUBE_PX, numberCanvasSize, numberGeometry, numberPieces } from './number-geometry';

const VALUES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

describe('numberGeometry', () => {
  it('uses one column up to five and two columns above', () => {
    expect(numberGeometry(4)).toMatchObject({ tall: 4, rest: 0, columns: 1 });
    expect(numberGeometry(4).height).toBeCloseTo(4.995, 6);
    expect(numberGeometry(7)).toMatchObject({ tall: 5, rest: 2, columns: 2 });
  });

  it('adds the arm overhang to the width and the peg to the body bottom', () => {
    expect(numberGeometry(7).width).toBeCloseTo(2 + 2 * ARM_OUT, 6);
    expect(numberGeometry(4).bodyBottom).toBeCloseTo(4.145, 6);
  });
});

describe('numberPieces', () => {
  it.each(VALUES)('draws exactly %i cubes including the head', (value) => {
    const pieces = numberPieces(value, false);
    const cubes = pieces.filter((piece) => piece.piece === 'cube' || piece.piece === 'head');
    expect(cubes).toHaveLength(value);
    expect(numberPieces(value, true).filter((piece) => piece.piece === 'cube' || piece.piece === 'headOpen')).toHaveLength(value);
  });

  it.each(VALUES)('keeps columns at five cubes or fewer for %i', (value) => {
    const columnCounts = new Map<number, number>();
    numberPieces(value, false)
      .filter((piece) => piece.piece === 'cube' || piece.piece === 'head')
      .forEach((piece) => columnCounts.set(piece.left, (columnCounts.get(piece.left) ?? 0) + 1));
    expect(Math.max(...columnCounts.values())).toBeLessThanOrEqual(5);
  });

  it('draws legs, two arms with one mirrored, a head and no peg for one', () => {
    const pieces = numberPieces(1, false);
    const names = pieces.map((piece) => piece.piece);
    expect(names).toContain('legL');
    expect(names).toContain('legR');
    expect(names).toContain('head');
    expect(names).not.toContain('peg');
    const arms = pieces.filter((piece) => piece.piece === 'arm');
    expect(arms).toHaveLength(2);
    expect(arms.filter((arm) => arm.mirrored)).toHaveLength(1);
  });

  it('uses the open head and one peg when talking with two columns', () => {
    const pieces = numberPieces(7, true);
    expect(pieces.map((piece) => piece.piece)).toContain('headOpen');
    expect(pieces.map((piece) => piece.piece)).not.toContain('head');
    expect(pieces.filter((piece) => piece.piece === 'peg')).toHaveLength(1);
  });

  it('draws legs first and the peg last', () => {
    const names = numberPieces(7, false).map((piece) => piece.piece);
    expect(names.slice(0, 2)).toEqual(['legL', 'legR']);
    expect(names[names.length - 1]).toBe('peg');
  });
});

describe('arm height', () => {
  const ARM_ROWS_FROM_BOTTOM: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 2, 5: 2, 6: 1, 7: 2, 8: 2, 9: 2, 10: 2 };

  it.each(VALUES)('hangs both arms of %i at the same row counted from the bottom', (value) => {
    const { bodyBottom } = numberGeometry(value);
    const arms = numberPieces(value, false).filter((piece) => piece.piece === 'arm');
    arms.forEach((arm) => expect(bodyBottom + 0.08 - arm.top).toBeCloseTo(ARM_ROWS_FROM_BOTTOM[value], 6));
  });
});

describe('numberCanvasSize', () => {
  it('rounds the geometry to whole pixels', () => {
    expect(numberCanvasSize(10, 128)).toEqual({ width: 316, height: 767 });
    expect(numberCanvasSize(1, CUBE_PX)).toEqual({ width: 188, height: 255 });
  });
});
