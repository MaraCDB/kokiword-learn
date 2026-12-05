import { describe, expect, it } from 'vitest';
import { toSceneManifest } from './scene-manifest';

const box = { left: 0, top: 0, width: 10, height: 10 };

function manifestWithAnimal(animal: string) {
  return {
    canvas: 1024,
    windows: { lid: box, base: box },
    masks: { lid: 'lid.png', base: 'base.png' },
    layers: [{ id: animal, order: 1, role: 'animal', file: `animals/${animal}.webp`, box, depth: 1, maxShift: null, animal }],
  };
}

describe('toSceneManifest', () => {
  it('accepts a forest animal layer', () => {
    expect(toSceneManifest(manifestWithAnimal('owl')).layers[0].animal).toBe('owl');
  });

  it('accepts a park animal layer', () => {
    expect(toSceneManifest(manifestWithAnimal('cat')).layers[0].animal).toBe('cat');
  });

  it('rejects an unknown animal', () => {
    expect(() => toSceneManifest(manifestWithAnimal('unicorn'))).toThrow('Unknown animal unicorn');
  });
});
