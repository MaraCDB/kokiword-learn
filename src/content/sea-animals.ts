import type { CharacterLabel } from './characters';
import type { LanguageCode } from './languages';

export const SEA_ANIMAL_IDS = ['fish', 'dolphin', 'whale', 'crab', 'starfish'] as const;
export type SeaAnimalId = (typeof SEA_ANIMAL_IDS)[number];

/** Whether the given id names one of the sea animals. */
export function isSeaAnimalId(value: string): value is SeaAnimalId {
  return SEA_ANIMAL_IDS.some((animal) => animal === value);
}

export const SEA_ANIMAL_SOURCE_NAMES: Record<SeaAnimalId, string> = {
  fish: 'pesce',
  dolphin: 'delfino',
  whale: 'balena',
  crab: 'granchio',
  starfish: 'stella',
};

export const SEA_ANIMAL_SOURCE_FILES: Record<SeaAnimalId, { still: string; sing: string }> = {
  fish: { still: 'pesce1.jpg', sing: 'pesce2.jpg' },
  dolphin: { still: 'delfino1.jpg', sing: 'delfino2.jpg' },
  whale: { still: 'balena1.jpg', sing: 'balena2.jpg' },
  crab: { still: 'granchio.jpg', sing: 'granchio2.jpg' },
  starfish: { still: 'stella1.jpg', sing: 'stella2.jpg' },
};

export const SEA_ANIMAL_NAMES: Record<SeaAnimalId, Record<LanguageCode, string>> = {
  fish: { it: 'pesce', en: 'fish', fr: 'poisson', es: 'pez', de: 'Fisch', ja: 'さかな' },
  dolphin: { it: 'delfino', en: 'dolphin', fr: 'dauphin', es: 'delfín', de: 'Delfin', ja: 'いるか' },
  whale: { it: 'balena', en: 'whale', fr: 'baleine', es: 'ballena', de: 'Wal', ja: 'くじら' },
  crab: { it: 'granchio', en: 'crab', fr: 'crabe', es: 'cangrejo', de: 'Krabbe', ja: 'かに' },
  starfish: { it: 'stella marina', en: 'starfish', fr: 'étoile de mer', es: 'estrella de mar', de: 'Seestern', ja: 'ひとで' },
};

export const SEA_ANIMAL_ROMAJI: Record<SeaAnimalId, string> = {
  fish: 'sakana',
  dolphin: 'iruka',
  whale: 'kujira',
  crab: 'kani',
  starfish: 'hitode',
};

/** Written name of a sea animal in a language; Japanese also carries the romaji reading. */
export function seaAnimalLabel(animal: SeaAnimalId, language: LanguageCode): CharacterLabel {
  return { figure: null, word: SEA_ANIMAL_NAMES[animal][language], reading: language === 'ja' ? SEA_ANIMAL_ROMAJI[animal] : null };
}
