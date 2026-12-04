import type { NumberId } from '../content/numbers';
import { numberValue } from '../content/numbers';
import type { Box } from './box';
import { numberGeometry } from './number-geometry';

export const CUBE = 58;
export const FRONT_FEET = 665;
export const BACK_FEET = 622;
export const BACK_SCALE = 0.88;
export const MAX_GAP = 40;
export const ROW_MARGIN = 20;

export type StageRow = 'front' | 'back';

export interface StageSlot {
  box: Box;
  row: StageRow;
}

/** Places the given numbers on the stage window: sorted by value, alternating front and back rows, evenly spaced and centred. */
export function rowLayout(placed: readonly NumberId[], stageWindow: Box): Map<NumberId, StageSlot> {
  const sizes = [...placed]
    .sort((first, second) => numberValue(first) - numberValue(second))
    .map((id, index) => {
      const row: StageRow = index % 2 === 1 ? 'back' : 'front';
      const scale = row === 'back' ? BACK_SCALE : 1;
      const { width, height } = numberGeometry(numberValue(id));
      return { id, row, width: width * CUBE * scale, height: height * CUBE * scale };
    });
  const totalWidth = sizes.reduce((sum, size) => sum + size.width, 0);
  const gap = sizes.length > 1 ? Math.min((stageWindow.width - ROW_MARGIN - totalWidth) / (sizes.length + 1), MAX_GAP) : 0;
  let left = stageWindow.left + (stageWindow.width - (totalWidth + gap * (sizes.length - 1))) / 2;
  const slots = new Map<NumberId, StageSlot>();
  sizes.forEach(({ id, row, width, height }) => {
    const feet = row === 'back' ? BACK_FEET : FRONT_FEET;
    slots.set(id, { box: { left, top: feet - height, width, height }, row });
    left += width + gap;
  });
  return slots;
}
