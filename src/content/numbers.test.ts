import { describe, expect, it } from 'vitest';
import { LANGUAGE_CODES } from './languages';
import { NUMBER_IDS, NUMBER_NAMES, NUMBER_ROMAJI, NUMBER_TINTS, digitColor, isNumberId, numberLabel, numberValue } from './numbers';

describe('numberValue', () => {
  it('reads the value out of the id', () => {
    expect(NUMBER_IDS.map(numberValue)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });
});

describe('NUMBER_NAMES', () => {
  it('has a non-empty name in every language for every number', () => {
    for (const id of NUMBER_IDS) {
      expect(Object.keys(NUMBER_NAMES[id]).sort()).toEqual([...LANGUAGE_CODES].sort());
      for (const language of LANGUAGE_CODES) {
        expect(NUMBER_NAMES[id][language].length).toBeGreaterThan(0);
      }
    }
  });

  it('has the agreed romaji reading for every number', () => {
    expect(NUMBER_IDS.map((id) => NUMBER_ROMAJI[id])).toEqual([
      'ichi',
      'ni',
      'san',
      'yon',
      'go',
      'roku',
      'nana',
      'hachi',
      'kyū',
      'jū',
    ]);
  });
});

describe('numberLabel', () => {
  it('carries the digit and the written name, without reading outside Japanese', () => {
    expect(numberLabel('n5', 'it')).toEqual({ figure: '5', word: 'cinque', reading: null });
  });

  it('adds the romaji reading in Japanese', () => {
    expect(numberLabel('n5', 'ja')).toEqual({ figure: '5', word: 'ご', reading: 'go' });
    expect(numberLabel('n4', 'ja')).toEqual({ figure: '4', word: 'よん', reading: 'yon' });
  });
});

describe('digitColor', () => {
  it('uses the tint of the number', () => {
    expect(digitColor('n1')).toBe('hsl(48, 85%, 50%)');
  });

  it('uses the purple of the untinted four', () => {
    expect(NUMBER_TINTS.n4).toBeNull();
    expect(digitColor('n4')).toBe('hsl(282, 45%, 50%)');
  });

  it('never goes lighter than 50 percent', () => {
    for (const id of NUMBER_IDS) {
      expect(digitColor(id)).toMatch(/^hsl\(\d+, \d+%, (\d|[1-4]\d|50)%\)$/);
    }
  });
});

describe('isNumberId', () => {
  it('accepts every number and nothing else', () => {
    expect(NUMBER_IDS.every(isNumberId)).toBe(true);
    expect(['cat', 'n0', 'n11', ''].some(isNumberId)).toBe(false);
  });
});
