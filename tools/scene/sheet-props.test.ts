import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readRgba } from '../images/sharp-io';
import { cutFromSheet, scaled, scatterTufts } from './sheet-props';

const SHEET_SIZE = 40;
const SQUARE = { left: 10, top: 12, size: 16 };
const HOLE = { left: 16, top: 18, size: 4 };
const WHITE = { r: 255, g: 255, b: 255 };

let folder: string;
let sheetFile: string;

const solid = (size: number, colour: { r: number; g: number; b: number }) =>
  sharp({ create: { width: size, height: size, channels: 3, background: colour } }).png().toBuffer();

const alphaAt = (image: { rgba: Uint8Array; width: number }, x: number, y: number) =>
  image.rgba[(y * image.width + x) * 4 + 3];

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'sheet-props-'));
  sheetFile = join(folder, 'sheet.png');
  await sharp({ create: { width: SHEET_SIZE, height: SHEET_SIZE, channels: 3, background: WHITE } })
    .composite([
      { input: await solid(SQUARE.size, { r: 40, g: 90, b: 60 }), left: SQUARE.left, top: SQUARE.top },
      { input: await solid(HOLE.size, WHITE), left: HOLE.left, top: HOLE.top },
    ])
    .png()
    .toFile(sheetFile);
});

afterAll(async () => {
  await rm(folder, { recursive: true, force: true });
});

describe('cutFromSheet', () => {
  const sheetBox = { left: 0, top: 0, width: SHEET_SIZE, height: SHEET_SIZE };
  const holeCentre = { x: HOLE.left - SQUARE.left + 1, y: HOLE.top - SQUARE.top + 1 };

  it('trims the object to its visible pixels and keeps its enclosed white gaps by default', async () => {
    const cutFile = join(folder, 'kept.png');
    await sharp(await cutFromSheet(sheetFile, sheetBox)).toFile(cutFile);
    const cut = await readRgba(cutFile);
    expect([cut.width, cut.height]).toEqual([SQUARE.size, SQUARE.size]);
    expect(alphaAt(cut, holeCentre.x, holeCentre.y)).toBe(255);
  });

  it('clears the enclosed white gaps when asked to', async () => {
    const cutFile = join(folder, 'cleared.png');
    await sharp(await cutFromSheet(sheetFile, sheetBox, true)).toFile(cutFile);
    const cut = await readRgba(cutFile);
    expect([cut.width, cut.height]).toEqual([SQUARE.size, SQUARE.size]);
    expect(alphaAt(cut, holeCentre.x, holeCentre.y)).toBe(0);
    expect(alphaAt(cut, 0, 0)).toBe(255);
  });
});

describe('scaled', () => {
  it('resizes to the given height and reports the new width', async () => {
    const result = await scaled(await solid(10, WHITE), 20, true);
    expect(result.width).toBe(20);
    expect((await sharp(result.data).metadata()).height).toBe(20);
  });
});

describe('scatterTufts', () => {
  it('steps the tufts across the span, standing on the bottom line, the last one ending at the span end', async () => {
    const tuft = await sharp({ create: { width: 10, height: 20, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 1 } } })
      .png()
      .toBuffer();
    const overlays = await scatterTufts([tuft], [{ source: 0, height: 20, flip: false }], 0, 30, 50, 0.5);
    expect(overlays.map((overlay) => overlay.left)).toEqual([0, 5, 10, 15, 20, 20]);
    expect(overlays.every((overlay) => overlay.top === 30)).toBe(true);
  });
});
