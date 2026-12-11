import type { AnimalId } from './animals';
import type { ForestAnimalId } from './forest-animals';
import type { SeaAnimalId } from './sea-animals';

export interface SoundCredit {
  title: string;
  author: string;
  license: string;
  licenseUrl: string;
  url: string;
}

export const SOUND_CREDITS: Record<AnimalId, SoundCredit> = {
  cat: {
    title: 'Felis silvestris catus',
    author: 'Jeanot',
    license: 'CC BY-SA 2.5',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/2.5/',
    url: 'https://commons.wikimedia.org/wiki/File:Felis_silvestris_catus.ogg',
  },
  dog: {
    title: 'Barking of a dog',
    author: 'Amada44',
    license: 'CC BY-SA 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    url: 'https://commons.wikimedia.org/wiki/File:Barking_of_a_dog.ogg',
  },
  cow: {
    title: 'Mudchute cow 1',
    author: 'Secretlondon',
    license: 'CC BY-SA 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    url: 'https://commons.wikimedia.org/wiki/File:Mudchute_cow_1.ogg',
  },
  horse: {
    title: 'Mares-Prefer-the-Voices-of-Highly-Fertile-Stallions-pone.0118468.s002',
    author: 'Lemasson A, Remeuf K, Trabalon M, Cuir F, Hausberger M',
    license: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    url: 'https://commons.wikimedia.org/wiki/File:Mares-Prefer-the-Voices-of-Highly-Fertile-Stallions-pone.0118468.s002.oga',
  },
  bird: {
    title: 'Joseph Sardin - Passer domesticus tschilp call',
    author: 'Joseph Sardin',
    license: 'CC0',
    licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    url: 'https://commons.wikimedia.org/wiki/File:Joseph_Sardin_-_Passer_domesticus_tschilp_call.oga',
  },
};

export const FOREST_SOUND_CREDITS: Partial<Record<ForestAnimalId, SoundCredit>> = {
  owl: {
    title: 'Strix aluco male',
    author: 'Vianney Bajart',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    url: 'https://commons.wikimedia.org/wiki/File:Strix_aluco_male.oga',
  },
  cricket: {
    title: 'Gryllus campestris 02 (HS)',
    author: 'Harald Süpfle',
    license: 'CC BY-SA 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    url: 'https://commons.wikimedia.org/wiki/File:Gryllus_campestris_02_(HS).ogg',
  },
};

const PUBLIC_DOMAIN_LICENSE = 'CC0';
const PUBLIC_DOMAIN_LICENSE_URL = 'https://creativecommons.org/publicdomain/zero/1.0/';
const PIXABAY_LICENSE = 'Pixabay Content License';
const PIXABAY_LICENSE_URL = 'https://pixabay.com/service/license-summary/';

export const SEA_SOUND_CREDITS: Record<SeaAnimalId, SoundCredit> = {
  fish: {
    title: 'bubble in water',
    author: 'krnbeatz',
    license: PIXABAY_LICENSE,
    licenseUrl: PIXABAY_LICENSE_URL,
    url: 'https://pixabay.com/sound-effects/nature-bubble-in-water-422579/',
  },
  dolphin: {
    title: 'lumba lumba',
    author: 'sondangsirait419',
    license: PIXABAY_LICENSE,
    licenseUrl: PIXABAY_LICENSE_URL,
    url: 'https://pixabay.com/sound-effects/nature-lumba-lumba-220055/',
  },
  whale: {
    title: "Thar'she blows",
    author: 'kaekhor',
    license: PUBLIC_DOMAIN_LICENSE,
    licenseUrl: PUBLIC_DOMAIN_LICENSE_URL,
    url: 'https://freesound.org/people/kaekhor/sounds/533985/',
  },
  crab: {
    title: 'Crab - Pincers, scissors',
    author: 'Vrymaa',
    license: PUBLIC_DOMAIN_LICENSE,
    licenseUrl: PUBLIC_DOMAIN_LICENSE_URL,
    url: 'https://freesound.org/people/Vrymaa/sounds/770030/',
  },
  starfish: {
    title: 'ZWOEF',
    author: 'Ballybally',
    license: PUBLIC_DOMAIN_LICENSE,
    licenseUrl: PUBLIC_DOMAIN_LICENSE_URL,
    url: 'https://freesound.org/people/Ballybally/sounds/698397/',
  },
};
