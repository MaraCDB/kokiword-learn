import type { AnimalId } from './animals';

export interface SoundCredit {
  title: string;
  author: string;
  license: string;
  url: string;
}

export const SOUND_CREDITS: Record<AnimalId, SoundCredit> = {
  cat: {
    title: 'Maullido de gata hembra joven',
    author: 'George Miquilena',
    license: 'CC0',
    url: 'https://commons.wikimedia.org/wiki/File:Maullido_de_gata_hembra_joven.ogg',
  },
  dog: {
    title: 'Barking of a dog',
    author: 'Amada44',
    license: 'CC BY-SA 3.0',
    url: 'https://commons.wikimedia.org/wiki/File:Barking_of_a_dog.ogg',
  },
  cow: {
    title: 'Mudchute cow 1',
    author: 'Secretlondon',
    license: 'CC BY-SA 3.0',
    url: 'https://commons.wikimedia.org/wiki/File:Mudchute_cow_1.ogg',
  },
  horse: {
    title: 'Wiehern',
    author: 'Hü.',
    license: 'Public domain',
    url: 'https://commons.wikimedia.org/wiki/File:Wiehern.ogg',
  },
  bird: {
    title: 'Joseph Sardin - Passer domesticus tschilp call',
    author: 'Joseph Sardin',
    license: 'CC0',
    url: 'https://commons.wikimedia.org/wiki/File:Joseph_Sardin_-_Passer_domesticus_tschilp_call.oga',
  },
};
