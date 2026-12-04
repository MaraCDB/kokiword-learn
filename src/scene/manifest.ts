import type { AnimalId } from '../content/animals';
import type { Box } from './box';

export type LayerRole = 'backdrop' | 'ground' | 'suitcase' | 'prop' | 'animal' | 'front';

export interface SceneLayer {
  id: string;
  order: number;
  role: LayerRole;
  file: string;
  box: Box;
  depth: number;
  maxShift: number | null;
  animal?: AnimalId;
}

export interface SceneManifest {
  canvas: 1024;
  windows: { lid: Box; base: Box };
  masks: { lid: string; base: string };
  layers: SceneLayer[];
}
