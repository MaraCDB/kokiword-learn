import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Box } from '../../src/scene/box';
import { readRgba } from './sharp-io';
import { measureWindows, writeWindowMasks } from './suitcase-windows';

const SIZE = 20;
const LID = { left: 3, top: 2, width: 6, height: 4 };
const BASE = { left: 3, top: 12, width: 10, height: 4 };
const EDGE_NOTCH = { left: 0, top: 8, width: 3, height: 3 };
const TINY_HOLE = { left: 16, top: 5, width: 1, height: 1 };

let workFolder = '';
let suitcaseFile = '';

function paintTransparent(rgba: Uint8Array, box: Box): void {
  for (let y = box.top; y < box.top + box.height; y++) {
    for (let x = box.left; x < box.left + box.width; x++) rgba[(y * SIZE + x) * 4 + 3] = 0;
  }
}

beforeAll(async () => {
  workFolder = await mkdtemp(join(tmpdir(), 'suitcase-windows-'));
  suitcaseFile = join(workFolder, 'open.png');
  const rgba = new Uint8Array(SIZE * SIZE * 4).fill(255);
  for (const box of [LID, BASE, EDGE_NOTCH, TINY_HOLE]) paintTransparent(rgba, box);
  await sharp(rgba, { raw: { width: SIZE, height: SIZE, channels: 4 } }).png().toFile(suitcaseFile);
});

afterAll(async () => {
  await rm(workFolder, { recursive: true, force: true });
});

describe('measureWindows', () => {
  it('returns the two largest enclosed holes, lid first, ignoring edge notches and small holes', async () => {
    expect(await measureWindows(suitcaseFile)).toEqual({ lid: LID, base: BASE });
  });

  it('rejects an image with fewer than two enclosed holes', async () => {
    const solidFile = join(workFolder, 'solid.png');
    await sharp({ create: { width: 4, height: 4, channels: 4, background: { r: 1, g: 2, b: 3, alpha: 1 } } })
      .png()
      .toFile(solidFile);
    await expect(measureWindows(solidFile)).rejects.toThrow('Expected 2 windows, found 0');
  });
});

describe('writeWindowMasks', () => {
  it('writes opaque masks only over the transparent pixels of each window box', async () => {
    await writeWindowMasks(suitcaseFile, { lid: LID, base: BASE }, workFolder);
    const expectedMasks: [string, Box][] = [
      ['window-lid.png', LID],
      ['window-base.png', BASE],
    ];
    for (const [fileName, box] of expectedMasks) {
      const mask = await readRgba(join(workFolder, fileName));
      expect(mask.width).toBe(SIZE);
      for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
          const insideBox = x >= box.left && x < box.left + box.width && y >= box.top && y < box.top + box.height;
          expect(mask.rgba[(y * SIZE + x) * 4 + 3]).toBe(insideBox ? 255 : 0);
        }
      }
    }
  });
});
