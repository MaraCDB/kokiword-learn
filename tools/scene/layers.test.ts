import { describe, expect, it } from 'vitest';
import { ANIMAL_IDS } from '../../src/content/animals';
import { FOREST_ANIMAL_IDS } from '../../src/content/forest-animals';
import { SEA_ANIMAL_IDS } from '../../src/content/sea-animals';
import {
  checkAnimalLayers,
  depthFor,
  maxShiftFor,
  parseLayerFileName,
  placeAnimal,
  roleForName,
  staleSceneOutputs,
} from './layers';

describe('parseLayerFileName', () => {
  it('reads order and name', () => {
    expect(parseLayerFileName('03_cespuglio.png')).toEqual({ order: 3, name: 'cespuglio' });
  });

  it('rejects a name without order', () => {
    expect(parseLayerFileName('cespuglio.png')).toBeNull();
  });
});

describe('roleForName', () => {
  it('maps animal names to their id', () => {
    expect(roleForName('cavallo')).toEqual({ role: 'animal', animal: 'horse' });
  });

  it('maps the fixed names', () => {
    expect(roleForName('fondale')).toEqual({ role: 'backdrop' });
    expect(roleForName('terreno')).toEqual({ role: 'ground' });
    expect(roleForName('valigia')).toEqual({ role: 'suitcase' });
    expect(roleForName('erba')).toEqual({ role: 'front' });
    expect(roleForName('palco')).toEqual({ role: 'ground' });
  });

  it('maps any other name to prop', () => {
    expect(roleForName('albero')).toEqual({ role: 'prop' });
  });

  it('maps forest animal names to their id and keeps park names', () => {
    expect(roleForName('gufo')).toEqual({ role: 'animal', animal: 'owl' });
    expect(roleForName('serpente')).toEqual({ role: 'animal', animal: 'snake' });
    expect(roleForName('gatto')).toEqual({ role: 'animal', animal: 'cat' });
  });

  it('maps sea animal names to their id, seaweed to front and keeps forest names', () => {
    expect(roleForName('balena')).toEqual({ role: 'animal', animal: 'whale' });
    expect(roleForName('stella')).toEqual({ role: 'animal', animal: 'starfish' });
    expect(roleForName('alghe')).toEqual({ role: 'front' });
    expect(roleForName('relitto')).toEqual({ role: 'prop' });
    expect(roleForName('gufo')).toEqual({ role: 'animal', animal: 'owl' });
  });
});

describe('checkAnimalLayers', () => {
  it('rejects a park animal in the forest', () => {
    expect(() => checkAnimalLayers(['cat', ...FOREST_ANIMAL_IDS], FOREST_ANIMAL_IDS)).toThrow(
      'Animal layers not allowed in this suitcase: cat',
    );
  });

  it('rejects any animal where no animal is allowed', () => {
    expect(() => checkAnimalLayers(['owl'], [])).toThrow('Animal layers not allowed in this suitcase: owl');
  });

  it('rejects a forest animal in the sea', () => {
    expect(() => checkAnimalLayers(['owl'], SEA_ANIMAL_IDS)).toThrow('Animal layers not allowed in this suitcase: owl');
  });

  it('reports the missing animals', () => {
    expect(() => checkAnimalLayers(['owl', 'frog', 'snake'], FOREST_ANIMAL_IDS)).toThrow(
      'Missing animal layers: wolf, cricket',
    );
  });

  it('accepts exactly the animals of the suitcase', () => {
    expect(() => checkAnimalLayers([...FOREST_ANIMAL_IDS].reverse(), FOREST_ANIMAL_IDS)).not.toThrow();
    expect(() => checkAnimalLayers(ANIMAL_IDS, ANIMAL_IDS)).not.toThrow();
    expect(() => checkAnimalLayers([], [])).not.toThrow();
  });
});

describe('placeAnimal', () => {
  it('scales the crop so the still pose matches the layer box', () => {
    expect(
      placeAnimal(
        { left: 500, top: 600, width: 100, height: 120 },
        { left: 20, top: 10, width: 200, height: 240 },
        { width: 260, height: 280 },
      ),
    ).toEqual({ left: 490, top: 595, width: 130, height: 140 });
  });
});

describe('depthFor', () => {
  it('runs from 0.2 at the back to 1 at the front', () => {
    expect(depthFor(0, 6)).toBeCloseTo(0.2);
    expect(depthFor(5, 6)).toBe(1);
  });

  it('puts a lone layer in front', () => {
    expect(depthFor(0, 1)).toBe(1);
  });
});

describe('maxShiftFor', () => {
  const window = { left: 100, top: 100, width: 400, height: 300 };

  it('returns the smallest overflow margin', () => {
    expect(maxShiftFor({ left: 76, top: 70, width: 448, height: 340 }, window)).toBe(10);
  });

  it('returns 0 for a layer equal to the window', () => {
    expect(maxShiftFor(window, window)).toBe(0);
  });

  it('returns 0 for a layer smaller than the window', () => {
    expect(maxShiftFor({ left: 120, top: 120, width: 300, height: 200 }, window)).toBe(0);
  });
});

describe('staleSceneOutputs', () => {
  const manifestFiles = ['scene/fondale.webp', 'scene/terreno.webp', 'animals/cat.webp'];

  it('returns scene images that no manifest layer uses', () => {
    expect(staleSceneOutputs(['fondale.webp', 'palma.webp', 'terreno.webp', 'retired.WEBP'], manifestFiles, 'scene/')).toEqual([
      'palma.webp',
      'retired.WEBP',
    ]);
  });

  it('keeps the window masks and other non-webp files', () => {
    expect(staleSceneOutputs(['window-lid.png', 'window-base.png', 'notes.txt'], manifestFiles, 'scene/')).toEqual([]);
  });

  it('matches names case-insensitively, so a file kept under another case is not removed', () => {
    expect(staleSceneOutputs(['Fondale.webp', 'TERRENO.WEBP'], manifestFiles, 'scene/')).toEqual([]);
    expect(staleSceneOutputs(['fondale.webp'], ['scene/Fondale.webp'], 'scene/')).toEqual([]);
  });

  it('does not match animal files by bare name', () => {
    expect(staleSceneOutputs(['cat.webp'], manifestFiles, 'scene/')).toEqual(['cat.webp']);
  });
});

describe('staleSceneOutputs with a suitcase folder prefix', () => {
  const teatroFiles = ['scene/teatro/fondale.webp', 'scene/teatro/palco.webp', 'scene/fondale.webp'];

  it('compares file names relative to the prefix', () => {
    expect(staleSceneOutputs(['fondale.webp', 'old.webp', 'PALCO.webp'], teatroFiles, 'scene/teatro/')).toEqual([
      'old.webp',
    ]);
  });

  it('never returns folders or masks', () => {
    expect(staleSceneOutputs(['teatro', 'window-lid.png'], teatroFiles, 'scene/')).toEqual([]);
  });

  it('treats the Parco files as unused when the prefix is the teatro folder', () => {
    expect(staleSceneOutputs(['fondale.webp'], ['scene/fondale.webp'], 'scene/teatro/')).toEqual(['fondale.webp']);
  });
});
