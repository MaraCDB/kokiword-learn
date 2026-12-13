import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HINT_FILE } from '../scene/hint';
import { singingFile } from '../scene/view';
import { SUITCASES } from './index';
import type { SuitcaseContent } from './types';

const ASSETS_DIR = join(import.meta.dirname, '../../public/assets');

function imageFilesOf(suitcase: SuitcaseContent): string[] {
  const characterFiles = suitcase.cast.characters.flatMap((character) => {
    const still = suitcase.cast.stillFile(character);
    return [still, singingFile(still)];
  });
  return [
    suitcase.closedImage,
    suitcase.manifest.masks.lid,
    suitcase.manifest.masks.base,
    ...suitcase.manifest.layers.map((layer) => layer.file),
    ...characterFiles,
  ];
}

describe('suitcase image assets', () => {
  it.each(SUITCASES.map((suitcase) => [suitcase.id, suitcase] as const))('%s has every image file', (_id, suitcase) => {
    const missing = imageFilesOf(suitcase).filter((file) => !existsSync(join(ASSETS_DIR, file)));
    expect(missing).toEqual([]);
  });

  it('has the hint finger image', () => {
    expect(existsSync(join(ASSETS_DIR, HINT_FILE))).toBe(true);
  });
});
