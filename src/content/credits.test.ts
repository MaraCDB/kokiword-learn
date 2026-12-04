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

  it('credits the cat sound to the Felis silvestris catus recording by Jeanot', () => {
    expect(SOUND_CREDITS.cat).toMatchObject({
      author: 'Jeanot',
      license: 'CC BY-SA 2.5',
      url: 'https://commons.wikimedia.org/wiki/File:Felis_silvestris_catus.ogg',
    });
  });

  it('links every licence to its official deed', () => {
    const deedByLicense: Record<string, string> = {
      'CC BY-SA 2.5': 'https://creativecommons.org/licenses/by-sa/2.5/',
      'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/',
      'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/',
      CC0: 'https://creativecommons.org/publicdomain/zero/1.0/',
    };
    for (const animal of ANIMAL_IDS) {
      const { license, licenseUrl } = SOUND_CREDITS[animal];
      expect(licenseUrl).toBe(deedByLicense[license]);
    }
  });
});
