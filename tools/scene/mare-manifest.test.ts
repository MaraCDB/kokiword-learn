import { describe, expect, it } from 'vitest';
import type { Box } from '../../src/scene/box';
import mare from '../../src/scene/mare.json';

const LID_MARGIN = 30;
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

  it('stands the wreck and the anchor on the base, clear of the starfish, the chest and the crab', () => {
    const { base } = mare.windows;
    const chest = layerById('forziere');
    for (const propId of ['relitto', 'ancora']) {
      const prop = layerById(propId);
      expect(prop.box.left).toBeGreaterThanOrEqual(base.left);
      expect(prop.box.top).toBeGreaterThanOrEqual(chest.box.top);
      expect(prop.box.top + prop.box.height).toBeLessThanOrEqual(chest.box.top + chest.box.height);
      expect(prop.order).toBeLessThan(layerById('starfish').order);
      for (const otherId of ['starfish', 'crab', 'forziere']) {
        expect(boxesOverlap(prop.box, layerById(otherId).box)).toBe(false);
      }
    }
    expect(boxesOverlap(layerById('relitto').box, layerById('ancora').box)).toBe(false);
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
