import { describe, expect, it } from 'vitest';
import { ANIMAL_IDS } from './animals';
import { SOUND_CREDITS } from './credits';

describe('SOUND_CREDITS', () => {
  it('has a complete credit for every animal and no null', () => {
    for (const animal of ANIMAL_IDS) {
      const credit = SOUND_CREDITS[animal];
      expect(credit).not.toBeNull();
      for (const value of Object.values(credit)) {
        expect(value.trim().length).toBeGreaterThan(0);
      }
      expect(credit.url.startsWith('https://')).toBe(true);
    }
  });
});
