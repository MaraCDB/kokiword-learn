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

function expectRatio(actual: { x: number; y: number }, x: number, y: number): void {
  expect(actual.x).toBeCloseTo(x);
  expect(actual.y).toBeCloseTo(y);
}

describe('tiltToRatio', () => {
  it.each([
    [0, 0, 40],
    [90, -40, 0],
    [180, 0, -40],
    [270, 40, 0],
    [-90, 40, 0],
  ])('is neutral at the resting tilt for screen angle %i', (angle, gamma, beta) => {
    expectRatio(tiltToRatio(gamma, beta, angle), 0, 0);
  });

  it('defaults to the portrait screen angle', () => {
    expectRatio(tiltToRatio(15, 0), 0.25, -0.5);
    expectRatio(tiltToRatio(0, 55), 0, 0.25);
  });

  it('takes x from beta and y from minus gamma at 90 degrees', () => {
    expectRatio(tiltToRatio(-40, 15, 90), 0.25, 0);
    expectRatio(tiltToRatio(-55, 0, 90), 0, 0.25);
  });

  it.each([270, -90])('inverts both axes at %i degrees', (angle) => {
    expectRatio(tiltToRatio(40, -15, angle), 0.25, 0);
    expectRatio(tiltToRatio(55, 0, angle), 0, 0.25);
  });

  it('flips both axes at 180 degrees', () => {
    expectRatio(tiltToRatio(-15, 0, 180), 0.25, -0.5);
    expectRatio(tiltToRatio(0, -55, 180), 0, 0.25);
  });

  it('clamps large tilts to half a unit', () => {
    expectRatio(tiltToRatio(-85, 60, 90), 0.5, 0.5);
    expectRatio(tiltToRatio(0, -60, 90), -0.5, -0.5);
  });

  it.each([90, 270])('does not jump when gamma wraps near plus or minus 90 at %i degrees', (angle) => {
    const sign = angle === 90 ? -1 : 1;
    const beforeWrap = tiltToRatio(sign * 89, 10, angle);
    const afterWrap = tiltToRatio(-sign * 89, 170, angle);
    expect(Math.abs(beforeWrap.x - afterWrap.x)).toBeLessThan(0.05);
    expect(Math.abs(beforeWrap.y - afterWrap.y)).toBeLessThan(0.05);
  });
});
