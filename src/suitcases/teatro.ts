import type { CharacterId } from '../content/characters';
import {
  NUMBER_IDS,
  NUMBER_NAMES,
  digitColor,
  isNumberId,
  numberLabel,
  numberValue,
  type NumberId,
} from '../content/numbers';
import { TEATRO_RULES } from '../game/rules';
import { CUBE_PX, numberCanvasSize } from '../scene/number-geometry';
import { rowLayout } from '../scene/row-layout';
import teatroJson from '../scene/teatro.json';
import type { SceneCast } from '../scene/view';
import { toSceneManifest } from './scene-manifest';
import type { SuitcaseContent } from './types';

function requireNumber(character: CharacterId): NumberId {
  if (!isNumberId(character)) {
    throw new Error(`Not a number: ${character}`);
  }
  return character;
}

const manifest = toSceneManifest(teatroJson);

const cast: SceneCast = {
  characters: NUMBER_IDS,
  stillFile: (character) => `numbers/${character}.webp`,
  crop(character) {
    const { width, height } = numberCanvasSize(numberValue(requireNumber(character)), CUBE_PX);
    return { crop: { width, height }, still: { left: 0, top: 0, width, height } };
  },
  placement: {
    kind: 'row',
    layout: (placed) => rowLayout(placed.filter(isNumberId), manifest.windows.base),
  },
};

export const TEATRO: SuitcaseContent = {
  id: 'teatro',
  name: 'Teatro',
  closedImage: 'suitcases/teatro-closed.webp',
  manifest,
  cast,
  rules: TEATRO_RULES,
  icon: (character) => {
    const number = requireNumber(character);
    return { kind: 'digit', text: String(numberValue(number)), color: digitColor(number) };
  },
  ariaName: (character) => NUMBER_NAMES[requireNumber(character)].it,
  label: (character, language) => numberLabel(requireNumber(character), language),
};
