import { describe, expect, it } from 'vitest';
import type { Box } from '../../src/scene/box';
import mare from '../../src/scene/mare.json';

const LID_MARGIN = 30;
const WRECK_BOTTOM_LIMIT = 630;
const CHEST_BOTTOM_LIMIT = 662;
const layerById = (id: string) => {
  const layer = mare.layers.find((candidate) => candidate.id === id);
  if (!layer) throw new Error(`Missing layer ${id}`);
  return layer;
};
const boxesOverlap = (first: Box, second: Box) =>
  first.left < second.left + second.width &&
  second.left < first.left + first.width &&
  first.top < second.top + second.height &&
  second.top < first.top + first.height;

describe('mare scene layout', () => {
  it('keeps the whale, dolphin and fish boxes inside the lid window with a margin', () => {
    const { lid } = mare.windows;
    for (const id of ['whale', 'dolphin', 'fish']) {
      const { box } = layerById(id);
      expect(box.left).toBeGreaterThanOrEqual(lid.left + LID_MARGIN);
      expect(box.top).toBeGreaterThanOrEqual(lid.top + LID_MARGIN);
      expect(box.left + box.width).toBeLessThanOrEqual(lid.left + lid.width - LID_MARGIN);
      expect(box.top + box.height).toBeLessThanOrEqual(lid.top + lid.height - LID_MARGIN);
    }
  });

  it('puts the whale on the right and the dolphin on the left', () => {
    expect(layerById('whale').box.left).toBeGreaterThan(layerById('dolphin').box.left);
  });

  it('keeps the wreck, the anchor and the chest off the lid animals', () => {
    for (const propId of ['relitto', 'ancora', 'forziere']) {
      for (const animalId of ['whale', 'dolphin', 'fish']) {
        expect(boxesOverlap(layerById(propId).box, layerById(animalId).box)).toBe(false);
      }
    }
  });

  it('keeps the anchor on the lid sand, drawn with the lid props before the animals', () => {
    const { lid } = mare.windows;
    const anchor = layerById('ancora');
    expect(anchor.box.left).toBeGreaterThanOrEqual(lid.left + LID_MARGIN);
    expect(anchor.box.left + anchor.box.width).toBeLessThanOrEqual(lid.left + lid.width - LID_MARGIN);
    expect(anchor.box.top + anchor.box.height).toBeLessThanOrEqual(lid.top + lid.height);
    expect(anchor.order).toBeLessThan(layerById('whale').order);
    expect(anchor.order).toBeGreaterThan(layerById('coralli').order);
    for (const otherId of ['relitto', 'forziere', 'starfish', 'crab']) {
      expect(boxesOverlap(anchor.box, layerById(otherId).box)).toBe(false);
    }
  });

  it('rests the wreck and the chest on the sand strip at the back of the base, above the painted stones', () => {
    const { base } = mare.windows;
    const wreck = layerById('relitto');
    const chest = layerById('forziere');
    expect(wreck.box.left).toBeGreaterThanOrEqual(base.left);
    expect(wreck.box.top + wreck.box.height).toBeLessThanOrEqual(WRECK_BOTTOM_LIMIT);
    expect(chest.box.top + chest.box.height).toBeLessThanOrEqual(CHEST_BOTTOM_LIMIT);
    for (const prop of [wreck, chest]) {
      expect(prop.order).toBeLessThan(layerById('starfish').order);
      for (const otherId of ['starfish', 'crab']) {
        expect(boxesOverlap(prop.box, layerById(otherId).box)).toBe(false);
      }
    }
    expect(boxesOverlap(wreck.box, chest.box)).toBe(false);
  });

  it('draws the chest right before the crab without touching it', () => {
    const chest = layerById('forziere');
    const crab = layerById('crab');
    expect(chest.order).toBe(crab.order - 1);
    expect(boxesOverlap(chest.box, crab.box)).toBe(false);
  });

  it('keeps the chest clear of the starfish and the crab inside the base window', () => {
    const { base } = mare.windows;
    const crab = layerById('crab').box;
    expect(boxesOverlap(layerById('forziere').box, layerById('starfish').box)).toBe(false);
    expect(crab.left + crab.width).toBeLessThanOrEqual(base.left + base.width - LID_MARGIN);
  });
});
