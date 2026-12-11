import { describe, expect, it } from 'vitest';
import { ANIMAL_IDS } from './animals';
import { FOREST_SOUND_CREDITS, SEA_SOUND_CREDITS, SOUND_CREDITS } from './credits';
import { SEA_ANIMAL_IDS } from './sea-animals';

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

describe('FOREST_SOUND_CREDITS', () => {
  it('credits the owl sound to the Strix aluco male recording by Vianney Bajart', () => {
    expect(FOREST_SOUND_CREDITS.owl).toEqual({
      title: 'Strix aluco male',
      author: 'Vianney Bajart',
      license: 'CC BY-SA 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
      url: 'https://commons.wikimedia.org/wiki/File:Strix_aluco_male.oga',
    });
  });

  it('credits the cricket sound to the Gryllus campestris 02 recording by Harald Süpfle', () => {
    expect(FOREST_SOUND_CREDITS.cricket).toEqual({
      title: 'Gryllus campestris 02 (HS)',
      author: 'Harald Süpfle',
      license: 'CC BY-SA 3.0',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
      url: 'https://commons.wikimedia.org/wiki/File:Gryllus_campestris_02_(HS).ogg',
    });
  });

  it('has no entry for the CC0 sounds', () => {
    expect(FOREST_SOUND_CREDITS.wolf).toBeUndefined();
    expect(FOREST_SOUND_CREDITS.frog).toBeUndefined();
    expect(FOREST_SOUND_CREDITS.snake).toBeUndefined();
  });

  it('only holds CC BY and CC BY-SA credits with a complete record linked to the official deed', () => {
    for (const credit of Object.values(FOREST_SOUND_CREDITS)) {
      expect(credit.license).toMatch(/^CC BY(-SA)? \d\.\d$/);
      expect(credit.licenseUrl).toBe(`https://creativecommons.org/licenses/${credit.license.includes('-SA') ? 'by-sa' : 'by'}/${credit.license.slice(-3)}/`);
      expect(credit.url.startsWith('https://')).toBe(true);
      for (const value of Object.values(credit)) expect(value.trim().length).toBeGreaterThan(0);
    }
  });
});

describe('SEA_SOUND_CREDITS', () => {
  it("credits the whale sound to the Thar'she blows recording by kaekhor", () => {
    expect(SEA_SOUND_CREDITS.whale).toEqual({
      title: "Thar'she blows",
      author: 'kaekhor',
      license: 'CC0',
      licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
      url: 'https://freesound.org/people/kaekhor/sounds/533985/',
    });
  });

  it('has a complete credit for every sea animal, licensed CC0 or Pixabay Content License with the matching link', () => {
    const licenseUrlByLicense: Record<string, string> = {
      CC0: 'https://creativecommons.org/publicdomain/zero/1.0/',
      'Pixabay Content License': 'https://pixabay.com/service/license-summary/',
    };
    for (const animal of SEA_ANIMAL_IDS) {
      const credit = SEA_SOUND_CREDITS[animal];
      expect(credit.licenseUrl).toBe(licenseUrlByLicense[credit.license]);
      expect(credit.url.startsWith('https://')).toBe(true);
      for (const value of Object.values(credit)) expect(value.trim().length).toBeGreaterThan(0);
    }
  });
});
