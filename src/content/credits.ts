import type { AnimalId } from './animals';

export interface SoundCredit {
  title: string;
  author: string;
  license: string;
  url: string;
}

export const SOUND_CREDITS: Record<AnimalId, SoundCredit | null> = {
  cat: null,
  dog: null,
  cow: null,
  horse: null,
  bird: null,
};
