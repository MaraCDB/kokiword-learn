import { describe, expect, it } from 'vitest';
import { LANGUAGE_CODES, isLanguageCode } from './languages';

describe('isLanguageCode', () => {
  it('accepts every language code and nothing else', () => {
    expect(LANGUAGE_CODES.every(isLanguageCode)).toBe(true);
    expect(['xx', 'IT', ''].some(isLanguageCode)).toBe(false);
  });
});
