import { describe, expect, it } from 'vitest';
import { easeOutCubic, nearestIndex, projectRest, ringOffset, wrapIndex } from './ring';

describe('wrapIndex', () => {
  it('leaves positive indices in range', () => {
    expect(wrapIndex(0, 5)).toBe(0);
    expect(wrapIndex(2, 5)).toBe(2);
    expect(wrapIndex(4, 5)).toBe(4);
  });
  it('wraps indices at the boundary', () => {
    expect(wrapIndex(5, 5)).toBe(0);
    expect(wrapIndex(6, 5)).toBe(1);
  });
  it('wraps negative indices', () => {
    expect(wrapIndex(-1, 5)).toBe(4);
    expect(wrapIndex(-6, 5)).toBe(4);
  });
});

describe('ringOffset', () => {
  it('puts the quiz just left of the Parco at start', () => expect(ringOffset(4, 0, 5)).toBe(-1));
  it('puts the Parco just right of the quiz', () => expect(ringOffset(0, 4, 5)).toBe(1));
  it('takes the shorter way round', () => {
    expect(ringOffset(2, 0, 5)).toBe(2);
    expect(ringOffset(3, 0, 5)).toBe(-2);
  });
  it('is fractional between suitcases', () => expect(ringOffset(1, 0.5, 5)).toBeCloseTo(0.5));
  it('works after many turns in both directions', () => {
    expect(ringOffset(4, -11, 5)).toBeCloseTo(0);
    expect(ringOffset(0, 13, 5)).toBeCloseTo(2);
  });
  it('never jumps while a suitcase is on screen', () => {
    for (let position = -10; position < 10; position += 0.05) {
      for (let index = 0; index < 5; index++) {
        const before = ringOffset(index, position, 5);
        const after = ringOffset(index, position + 0.05, 5);
        if (Math.abs(before) <= 1.82 && Math.abs(after) <= 1.82) expect(after - before).toBeCloseTo(-0.05);
      }
    }
  });
});

describe('nearestIndex', () => {
  it('wraps backwards to the quiz', () => expect(nearestIndex(-1, 5)).toBe(4));
  it('wraps forwards to the Parco', () => expect(nearestIndex(4.6, 5)).toBe(0));
});

describe('projectRest', () => {
  it('rests on the nearest suitcase without speed', () => expect(projectRest(0.4, 0)).toBe(0));
  it('glides on with speed', () => expect(projectRest(0.4, 0.004)).toBe(1));
  it('glides at most three suitcases', () => {
    expect(projectRest(0, 1)).toBe(3);
    expect(projectRest(0, -1)).toBe(-3);
  });
});

describe('easeOutCubic', () => {
  it('starts at 0 and ends at 1', () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
  });
});
