export const ARM_WIDTH = (175 * 0.95) / 570;
export const ARM_OUT = ARM_WIDTH * 0.8;
export const ARM_HEIGHT = 0.95;
export const LEG_HEIGHT = 0.9;
export const PEG_HEIGHT = 0.145;

const MAX_COLUMN_HEIGHT = 5;
const MAX_ARM_ROWS = 2;
const LEG_LEFT_WIDTH = (137 * LEG_HEIGHT) / 615;
const LEG_RIGHT_WIDTH = (140 * LEG_HEIGHT) / 615;
const LEG_OVERLAP = 0.05;
const LEG_SPREAD = 0.145;
const ARM_DROP = 0.08;
const HEAD_RISE = 62 / 455;
const HEAD_HEIGHT = 512 / 455;
const PEG_WIDTH = 0.385;
const PEG_SINK = 0.135;

export interface NumberGeometry {
  tall: number;
  rest: number;
  columns: 1 | 2;
  width: number;
  height: number;
  bodyBottom: number;
}

export type NumberPiece = 'head' | 'headOpen' | 'cube' | 'arm' | 'legL' | 'legR' | 'peg';

export interface PiecePlacement {
  piece: NumberPiece;
  left: number;
  top: number;
  width: number;
  height: number;
  mirrored: boolean;
}

/** Size of a number character in cube-side units: a tall column of up to 5 cubes plus a second column for the rest. */
export function numberGeometry(value: number): NumberGeometry {
  const tall = Math.min(value, MAX_COLUMN_HEIGHT);
  const rest = value > MAX_COLUMN_HEIGHT ? value - MAX_COLUMN_HEIGHT : 0;
  const columns = rest ? 2 : 1;
  return {
    tall,
    rest,
    columns,
    width: columns + 2 * ARM_OUT,
    height: PEG_HEIGHT + tall + LEG_HEIGHT - LEG_OVERLAP,
    bodyBottom: PEG_HEIGHT + tall,
  };
}

/** Pieces of a number character in drawing order, positioned in cube-side units inside its own box. */
export function numberPieces(value: number, talking: boolean): PiecePlacement[] {
  const { tall, rest, columns, bodyBottom } = numberGeometry(value);
  const legTop = bodyBottom - LEG_OVERLAP;
  const leftLegCenter = ARM_OUT + 0.5 - (columns === 1 ? LEG_SPREAD : 0);
  const rightLegCenter = ARM_OUT + (columns === 1 ? 0.5 + LEG_SPREAD : 1.5);
  const armRowsFromBottom = rest ? Math.min(rest, MAX_ARM_ROWS) : Math.min(Math.max(tall - 1, 1), MAX_ARM_ROWS);
  const armTop = bodyBottom - armRowsFromBottom + ARM_DROP;
  const pieces: PiecePlacement[] = [
    { piece: 'legL', left: leftLegCenter - LEG_LEFT_WIDTH / 2, top: legTop, width: LEG_LEFT_WIDTH, height: LEG_HEIGHT, mirrored: false },
    { piece: 'legR', left: rightLegCenter - LEG_RIGHT_WIDTH / 2, top: legTop, width: LEG_RIGHT_WIDTH, height: LEG_HEIGHT, mirrored: false },
    { piece: 'arm', left: 0, top: armTop, width: ARM_WIDTH, height: ARM_HEIGHT, mirrored: false },
    { piece: 'arm', left: columns + 2 * ARM_OUT - ARM_WIDTH, top: armTop, width: ARM_WIDTH, height: ARM_HEIGHT, mirrored: true },
  ];
  [tall, rest].forEach((height, column) => {
    const left = ARM_OUT + column;
    for (let index = 0; index < height; index++) {
      const top = bodyBottom - (index + 1);
      if (column === 0 && index === height - 1) {
        pieces.push({ piece: talking ? 'headOpen' : 'head', left, top: top - HEAD_RISE, width: 1, height: HEAD_HEIGHT, mirrored: false });
      } else {
        pieces.push({ piece: 'cube', left, top, width: 1, height: 1, mirrored: false });
      }
    }
    if (column === 1 && height) {
      pieces.push({ piece: 'peg', left: left + 0.5 - PEG_WIDTH / 2, top: bodyBottom - height - PEG_SINK, width: PEG_WIDTH, height: PEG_HEIGHT, mirrored: false });
    }
  });
  return pieces;
}

export const CUBE_PX = 128;

/** Pixel size of a number character image when one cube side measures `cubePx` pixels. */
export function numberCanvasSize(value: number, cubePx: number): { width: number; height: number } {
  const { width, height } = numberGeometry(value);
  return { width: Math.round(width * cubePx), height: Math.round(height * cubePx) };
}
