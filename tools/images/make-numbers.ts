import { resolve } from 'node:path';
import sharp from 'sharp';
import { NUMBER_IDS, NUMBER_TINTS, numberValue } from '../../src/content/numbers';
import { CUBE_PX, numberCanvasSize, numberPieces } from '../../src/scene/number-geometry';
import type { NumberPiece } from '../../src/scene/number-geometry';
import { fromRgba, kokiPath, readRgba, writeImage } from './sharp-io';
import type { RawImage } from './sharp-io';
import { keyMagentaSoft, PIECE_SOURCES, recolorPurple } from './number-pieces';

const WEBP_QUALITY = 85;
const SHEET_BACKGROUND = '#fbf5e6';
const SHEET_PADDING = 12;
const OUTPUT_FOLDER = resolve('public', 'assets', 'numbers');
const SHEET_FILE = resolve('.superpowers', 'preview', 'numbers-sheet.png');
const PIECE_NAMES: NumberPiece[] = ['head', 'headOpen', 'cube', 'arm', 'legL', 'legR', 'peg'];

const keyedPieces = new Map<NumberPiece, RawImage>();
for (const name of PIECE_NAMES) {
  const { file, x, y, w, h } = PIECE_SOURCES[name];
  const source = await readRgba(kokiPath('Ambienti', 'Teatro numeri', 'pezzi_numeri', file), { left: x, top: y, width: w, height: h });
  keyedPieces.set(name, { ...source, rgba: keyMagentaSoft(source.rgba) });
}

async function buildNumber(id: (typeof NUMBER_IDS)[number], talking: boolean): Promise<Buffer> {
  const value = numberValue(id);
  const tint = NUMBER_TINTS[id];
  const canvas = numberCanvasSize(value, CUBE_PX);
  const layers: sharp.OverlayOptions[] = [];
  for (const placement of numberPieces(value, talking)) {
    const keyed = keyedPieces.get(placement.piece)!;
    const left = Math.round(placement.left * CUBE_PX);
    const top = Math.round(placement.top * CUBE_PX);
    const width = Math.min(Math.round(placement.width * CUBE_PX), canvas.width - left);
    const height = Math.min(Math.round(placement.height * CUBE_PX), canvas.height - top);
    let pipeline = fromRgba({ ...keyed, rgba: recolorPurple(keyed.rgba, tint) }).resize(width, height, { fit: 'fill' });
    if (placement.mirrored) pipeline = pipeline.flop();
    layers.push({ input: await pipeline.png().toBuffer(), left, top });
  }
  return sharp({ create: { ...canvas, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(layers)
    .png()
    .toBuffer();
}

const sheetCells: sharp.OverlayOptions[] = [];
const cellWidth = numberCanvasSize(10, CUBE_PX).width + SHEET_PADDING * 2;
const cellHeight = numberCanvasSize(10, CUBE_PX).height + SHEET_PADDING * 2;

for (const [rowIndex, talking] of [false, true].entries()) {
  for (const [columnIndex, id] of NUMBER_IDS.entries()) {
    const image = await buildNumber(id, talking);
    const { height } = numberCanvasSize(numberValue(id), CUBE_PX);
    await writeImage(sharp(image).webp({ quality: WEBP_QUALITY }), resolve(OUTPUT_FOLDER, talking ? `${id}-sing.webp` : `${id}.webp`));
    sheetCells.push({
      input: image,
      left: columnIndex * cellWidth + SHEET_PADDING,
      top: rowIndex * cellHeight + SHEET_PADDING + (cellHeight - SHEET_PADDING * 2 - height),
    });
  }
}

await writeImage(
  sharp({ create: { width: cellWidth * NUMBER_IDS.length, height: cellHeight * 2, channels: 4, background: SHEET_BACKGROUND } })
    .composite(sheetCells)
    .png(),
  SHEET_FILE,
);
