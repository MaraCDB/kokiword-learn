import type { CharacterLabel } from './characters';
import type { LanguageCode } from './languages';

export const NUMBER_IDS = ['n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'n8', 'n9', 'n10'] as const;
export type NumberId = (typeof NUMBER_IDS)[number];

/** Whether the given id names one of the numbers. */
export function isNumberId(value: string): value is NumberId {
  return NUMBER_IDS.some((number) => number === value);
}

export interface Tint {
  h: number;
  s: number;
  l: number;
}

export const NUMBER_NAMES: Record<NumberId, Record<LanguageCode, string>> = {
  n1: { it: 'uno', en: 'one', fr: 'un', es: 'uno', de: 'eins', ja: 'いち' },
  n2: { it: 'due', en: 'two', fr: 'deux', es: 'dos', de: 'zwei', ja: 'に' },
  n3: { it: 'tre', en: 'three', fr: 'trois', es: 'tres', de: 'drei', ja: 'さん' },
  n4: { it: 'quattro', en: 'four', fr: 'quatre', es: 'cuatro', de: 'vier', ja: 'よん' },
  n5: { it: 'cinque', en: 'five', fr: 'cinq', es: 'cinco', de: 'fünf', ja: 'ご' },
  n6: { it: 'sei', en: 'six', fr: 'six', es: 'seis', de: 'sechs', ja: 'ろく' },
  n7: { it: 'sette', en: 'seven', fr: 'sept', es: 'siete', de: 'sieben', ja: 'なな' },
  n8: { it: 'otto', en: 'eight', fr: 'huit', es: 'ocho', de: 'acht', ja: 'はち' },
  n9: { it: 'nove', en: 'nine', fr: 'neuf', es: 'nueve', de: 'neun', ja: 'きゅう' },
  n10: { it: 'dieci', en: 'ten', fr: 'dix', es: 'diez', de: 'zehn', ja: 'じゅう' },
};

export const NUMBER_ROMAJI: Record<NumberId, string> = {
  n1: 'ichi',
  n2: 'ni',
  n3: 'san',
  n4: 'yon',
  n5: 'go',
  n6: 'roku',
  n7: 'nana',
  n8: 'hachi',
  n9: 'kyū',
  n10: 'jū',
};

export const NUMBER_TINTS: Record<NumberId, Tint | null> = {
  n1: { h: 48, s: 0.85, l: 0.58 },
  n2: { h: 200, s: 0.7, l: 0.6 },
  n3: { h: 135, s: 0.45, l: 0.5 },
  n4: null,
  n5: { h: 25, s: 0.85, l: 0.57 },
  n6: { h: 335, s: 0.7, l: 0.66 },
  n7: { h: 172, s: 0.6, l: 0.45 },
  n8: { h: 2, s: 0.7, l: 0.56 },
  n9: { h: 225, s: 0.6, l: 0.52 },
  n10: { h: 80, s: 0.6, l: 0.5 },
};

const UNTINTED_DIGIT_TINT: Tint = { h: 282, s: 0.45, l: 0.5 };
const MAX_DIGIT_LIGHTNESS = 0.5;

/** Numeric value of a number character: 'n7' gives 7. */
export function numberValue(id: NumberId): number {
  return Number(id.slice(1));
}

/** Digit, written name and, in Japanese, the romaji reading of a number in a language. */
export function numberLabel(id: NumberId, language: LanguageCode): CharacterLabel {
  return {
    figure: String(numberValue(id)),
    word: NUMBER_NAMES[id][language],
    reading: language === 'ja' ? NUMBER_ROMAJI[id] : null,
  };
}

/** CSS colour of the digit shown on a number's label: its tint, capped in lightness so it reads on the light label. */
export function digitColor(id: NumberId): string {
  const { h, s, l } = NUMBER_TINTS[id] ?? UNTINTED_DIGIT_TINT;
  return `hsl(${h}, ${Math.round(s * 100)}%, ${Math.round(Math.min(l, MAX_DIGIT_LIGHTNESS) * 100)}%)`;
}
