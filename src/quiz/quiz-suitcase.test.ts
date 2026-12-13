import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { QUIZ_ASSETS, QUIZ_SUITCASE } from './quiz-suitcase';

const assetFile = (asset: string) => resolve('public/assets', asset);

const sizeOf = async (asset: string) => {
  const { width, height } = await sharp(assetFile(asset)).metadata();
  return { width, height };
};

describe('quiz suitcase', () => {
  it('has every quiz image on disk', () => {
    for (const asset of Object.values(QUIZ_ASSETS)) expect(existsSync(assetFile(asset)), asset).toBe(true);
  });

  it('keeps the board above the stage inside the open suitcase', () => {
    const { width, height, lid, stage, frontTop } = QUIZ_SUITCASE.open;
    for (const box of [lid, stage]) {
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.top).toBeGreaterThanOrEqual(0);
      expect(box.left + box.width).toBeLessThanOrEqual(width);
      expect(box.top + box.height).toBeLessThanOrEqual(height);
    }
    expect(lid.top + lid.height).toBeLessThanOrEqual(stage.top);
    expect(frontTop).toBeGreaterThan(stage.top + stage.height / 2);
    expect(frontTop).toBeLessThan(height);
  });

  it('has a board wider than tall', () => {
    expect(QUIZ_SUITCASE.open.lid.width).toBeGreaterThan(QUIZ_SUITCASE.open.lid.height);
  });

  it('overlays the question mark on the closed suitcase', async () => {
    expect(await sizeOf(QUIZ_ASSETS.question)).toEqual(await sizeOf(QUIZ_ASSETS.closed));
    expect(await sizeOf(QUIZ_ASSETS.front)).toEqual(await sizeOf(QUIZ_ASSETS.open));
    expect(await sizeOf(QUIZ_ASSETS.closed)).toEqual(QUIZ_SUITCASE.closed);
    expect(await sizeOf(QUIZ_ASSETS.open)).toEqual({ width: QUIZ_SUITCASE.open.width, height: QUIZ_SUITCASE.open.height });
  });
});
