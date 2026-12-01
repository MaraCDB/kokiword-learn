import { describe, expect, it } from 'vitest';
import { leapPosition, parallaxOffset, tiltToRatio } from './motion';

const START = { x: -20, y: 40 };
const END = { x: 30, y: 60 };

describe('leapPosition', () => {
  it('starts at the start point at half scale', () => {
    const position = leapPosition(0, START, END);
    expect(position.x).toBeCloseTo(START.x);
    expect(position.y).toBeCloseTo(START.y);
    expect(position.scale).toBe(0.5);
  });

  it('ends at the end point at full scale', () => {
    const position = leapPosition(1, START, END);
    expect(position.x).toBeCloseTo(END.x);
    expect(position.y).toBeCloseTo(END.y);
    expect(position.scale).toBe(1);
  });

  it('rises 26 percent above the eased path at the midpoint', () => {
    const eased = 1 - 0.5 ** 3;
    const position = leapPosition(0.5, START, END);
    expect(position.x).toBeCloseTo(START.x + (END.x - START.x) * eased);
    expect(position.y).toBeCloseTo(START.y + (END.y - START.y) * eased - 26);
    expect(position.scale).toBeCloseTo(0.5 + 0.5 * eased);
  });
});

describe('parallaxOffset', () => {
  it('scales with stage width and depth, halving the vertical shift', () => {
    expect(parallaxOffset({ x: 1, y: 1 }, 1, 1000, null)).toEqual({ x: 18, y: 9 });
    expect(parallaxOffset({ x: -1, y: 0 }, 0.5, 1000, null)).toEqual({ x: -9, y: 0 });
  });

  it('limits each axis to the maximum shift', () => {
    expect(parallaxOffset({ x: 1, y: 1 }, 1, 1000, 5)).toEqual({ x: 5, y: 5 });
    expect(parallaxOffset({ x: -1, y: -1 }, 1, 1000, 5)).toEqual({ x: -5, y: -5 });
  });
});

describe('tiltToRatio', () => {
  it('clamps large tilts to half a unit', () => {
    expect(tiltToRatio(60, 100)).toEqual({ x: 0.5, y: 0.5 });
    expect(tiltToRatio(-60, -100)).toEqual({ x: -0.5, y: -0.5 });
  });

  it('is neutral at rest', () => {
    expect(tiltToRatio(0, 40)).toEqual({ x: 0, y: 0 });
  });

  it('scales linearly inside the range', () => {
    expect(tiltToRatio(15, 55)).toEqual({ x: 0.25, y: 0.25 });
  });
});
