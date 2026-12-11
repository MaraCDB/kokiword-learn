import { describe, expect, it } from 'vitest';
import { ANIMAL_IDS } from '../content/animals';
import { FOREST_ANIMAL_IDS, type ForestAnimalId } from '../content/forest-animals';
import { NUMBER_IDS, digitColor } from '../content/numbers';
import { SEA_ANIMAL_IDS } from '../content/sea-animals';
import { labelAnchor } from '../scene/label';
import { BOSCO } from './bosco';
import { SUITCASES } from './index';
import { MARE } from './mare';

const boscoLayerOf = (id: string) => {
  const found = BOSCO.manifest.layers.find((layer) => layer.id === id);
  if (!found) throw new Error(`No ${id} layer`);
  return found;
};

const boscoStillOf = (animal: ForestAnimalId) => {
  const { box } = boscoLayerOf(animal);
  const crop = BOSCO.cast.crop(animal);
  const scale = box.height / crop.crop.height;
  const feet = labelAnchor(box, crop, 0);
  return { feetX: feet.x, feetY: feet.y, left: box.left + crop.still.left * scale, height: crop.still.height * scale };
};

describe('SUITCASES', () => {
  it('lists the parco, the teatro, the bosco and the mare in that order', () => {
    expect(SUITCASES.map((suitcase) => suitcase.id)).toEqual(['parco', 'teatro', 'bosco', 'mare']);
    expect(SUITCASES.map((suitcase) => suitcase.name)).toEqual(['Parco', 'Teatro', 'Bosco', 'Mare']);
  });

  it('casts the sea animals in the mare', () => {
    expect(MARE.cast.characters).toEqual(SEA_ANIMAL_IDS);
    expect(MARE.cast.placement.kind).toBe('fixed');
    expect(MARE.cast.stillFile('whale')).toBe('animals/whale.webp');
  });

  it('gives the mare image icons, Italian aria names and labels with the Japanese reading', () => {
    expect(MARE.icon('crab')).toEqual({ kind: 'image', file: 'animals/crab.webp' });
    expect(MARE.ariaName('whale')).toBe('balena');
    expect(MARE.label('dolphin', 'ja').reading).toBe('iruka');
    expect(() => MARE.icon('cat')).toThrow('Not a sea animal: cat');
  });

  it('places every sea animal exactly once in the mare manifest', () => {
    const placedAnimals = MARE.manifest.layers.flatMap((layer) => (layer.animal ? [layer.animal] : []));
    expect([...placedAnimals].sort()).toEqual([...SEA_ANIMAL_IDS].sort());
  });

  it('casts the forest animals in the bosco', () => {
    expect(BOSCO.cast.characters).toEqual(FOREST_ANIMAL_IDS);
    expect(BOSCO.cast.placement.kind).toBe('fixed');
    expect(BOSCO.cast.stillFile('owl')).toBe('animals/owl.webp');
  });

  it('gives the bosco image icons, Italian aria names and labels with the Japanese reading', () => {
    expect(BOSCO.icon('frog')).toEqual({ kind: 'image', file: 'animals/frog.webp' });
    expect(BOSCO.ariaName('wolf')).toBe('lupo');
    expect(BOSCO.label('cricket', 'ja').reading).toBe('kōrogi');
    expect(() => BOSCO.icon('cat')).toThrow('Not a forest animal: cat');
  });

  it('places every forest animal exactly once in the bosco manifest', () => {
    const placedAnimals = BOSCO.manifest.layers.flatMap((layer) => (layer.animal ? [layer.animal] : []));
    expect([...placedAnimals].sort()).toEqual([...FOREST_ANIMAL_IDS].sort());
  });

  it('perches the owl on the oak and stands the wolf front-left on the meadow', () => {
    const { windows } = BOSCO.manifest;
    const oak = boscoLayerOf('quercia');
    const owl = boscoStillOf('owl');
    const wolf = boscoStillOf('wolf');

    expect(boscoLayerOf('owl').order).toBe(oak.order + 1);
    expect(owl.feetX).toBeGreaterThan(oak.box.left);
    expect(owl.feetX).toBeLessThan(oak.box.left + oak.box.width);
    expect(owl.feetY).toBeLessThan(windows.base.top);
    expect(owl.height).toBeGreaterThanOrEqual(boscoStillOf('cricket').height - 0.5);
    expect(boscoLayerOf('wolf').order).toBeGreaterThan(boscoLayerOf('ciuffi').order);
    expect(wolf.feetY).toBeGreaterThan(windows.base.top + windows.base.height / 2);
    expect(wolf.feetX).toBeLessThan(boscoStillOf('frog').feetX);
  });

  it('keeps the wolf clear of the base edge, sizes the frog like the wolf and fills the oak gap with a bush', () => {
    const { windows } = BOSCO.manifest;
    const wolf = boscoStillOf('wolf');
    const frog = boscoStillOf('frog');
    const frogSlotCenter = windows.base.left + (windows.base.width / FOREST_ANIMAL_IDS.length) * 2.5;
    const meadowDetails = boscoLayerOf('ciuffi');

    expect(wolf.left - windows.base.left).toBeGreaterThanOrEqual(75);
    expect(frog.height).toBeLessThanOrEqual(wolf.height + 0.5);
    expect(frog.height).toBeGreaterThanOrEqual(wolf.height - 1);
    expect(Math.abs(frog.feetX - frogSlotCenter)).toBeLessThanOrEqual(1);
    expect(frog.feetY).toBeCloseTo(wolf.feetY, 0);
    expect(meadowDetails.box.left).toBeGreaterThan(wolf.feetX);
    expect(meadowDetails.box.left).toBeLessThan(frog.left - 100);
    expect(meadowDetails.box.top).toBeLessThan(windows.base.top + 40);
  });

  it('casts the animals in the parco and the numbers in the teatro', () => {
    const [parco, teatro] = SUITCASES;
    expect(parco.cast.characters).toEqual(ANIMAL_IDS);
    expect(teatro.cast.characters).toEqual(NUMBER_IDS);
    expect(parco.cast.placement.kind).toBe('fixed');
    expect(teatro.cast.placement.kind).toBe('row');
  });

  it('gives the parco 5 image icons and the teatro 10 digit icons', () => {
    const [parco, teatro] = SUITCASES;
    expect(parco.cast.characters.map((character) => parco.icon(character))).toEqual([
      { kind: 'image', file: 'animals/cat.webp' },
      { kind: 'image', file: 'animals/dog.webp' },
      { kind: 'image', file: 'animals/cow.webp' },
      { kind: 'image', file: 'animals/horse.webp' },
      { kind: 'image', file: 'animals/bird.webp' },
    ]);
    expect(teatro.cast.characters).toHaveLength(10);
    expect(teatro.icon('n7')).toEqual({ kind: 'digit', text: '7', color: digitColor('n7') });
    expect(teatro.icon('n10')).toEqual({ kind: 'digit', text: '10', color: digitColor('n10') });
  });

  it('names characters in Italian for the screen reader', () => {
    const [parco, teatro] = SUITCASES;
    expect(parco.ariaName('cat')).toBe('gatto');
    expect(teatro.ariaName('n3')).toBe('tre');
  });

  it('labels characters with their own kind of label', () => {
    const [parco, teatro] = SUITCASES;
    expect(parco.label('dog', 'it')).toEqual({ figure: null, word: 'cane', reading: null });
    expect(teatro.label('n3', 'ja')).toEqual({ figure: '3', word: 'さん', reading: 'san' });
  });

  it('refuses a character of the other suitcase', () => {
    const [parco, teatro] = SUITCASES;
    expect(() => parco.ariaName('n3')).toThrow();
    expect(() => teatro.ariaName('cat')).toThrow();
  });

  it('keeps the parco on its fixed animal crops and the teatro on whole-image crops', () => {
    const [parco, teatro] = SUITCASES;
    expect(parco.cast.crop('cat').crop).toEqual({ width: 717, height: 847 });
    const { crop, still } = teatro.cast.crop('n4');
    expect(still).toEqual({ left: 0, top: 0, ...crop });
    expect(parco.cast.stillFile('cat')).toBe('animals/cat.webp');
    expect(teatro.cast.stillFile('n4')).toBe('numbers/n4.webp');
  });

  it('lays the teatro row inside the base window of its manifest', () => {
    const teatro = SUITCASES[1];
    if (teatro.cast.placement.kind !== 'row') throw new Error('teatro must be a row');
    const slots = teatro.cast.placement.layout(['n3', 'n1']);
    const { left, width } = teatro.manifest.windows.base;
    expect([...slots.keys()]).toEqual(['n1', 'n3']);
    for (const slot of slots.values()) {
      expect(slot.box.left).toBeGreaterThanOrEqual(left);
      expect(slot.box.left + slot.box.width).toBeLessThanOrEqual(left + width);
    }
  });

  it('closes each suitcase with its own image', () => {
    expect(SUITCASES.map((suitcase) => suitcase.closedImage)).toEqual([
      'suitcase-closed.webp',
      'suitcases/teatro-closed.webp',
      'suitcases/bosco-closed.webp',
      'suitcases/mare-closed.webp',
    ]);
  });
});
