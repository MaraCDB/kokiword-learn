import { describe, expect, it } from 'vitest';
import type { Box } from '../../src/scene/box';
import mare from '../../src/scene/mare.json';

const LID_MARGIN = 30;
const BASE_MARGIN = 30;

/**
 * Lowest y, on the 1024 px scene canvas, where the wreck bottom edge still sits on the plain sand strip at the back of
 * the base window. Measured by hand on the composed scene from valigia_mare_aperta2.png: below it the wreck would cover
 * the painted stones. Stone and pebble boxes are in tools/scene/make-mare-layers.ts.
 */
const WRECK_SAND_STRIP_BOTTOM_Y = 630;

/** Same measurement as WRECK_SAND_STRIP_BOTTOM_Y, taken at the chest position. */
const CHEST_SAND_STRIP_BOTTOM_Y = 662;
const LID_ANIMAL_IDS = ['whale', 'dolphin', 'fish'];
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
    for (const id of LID_ANIMAL_IDS) {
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
      for (const animalId of LID_ANIMAL_IDS) {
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
    expect(wreck.box.top + wreck.box.height).toBeLessThanOrEqual(WRECK_SAND_STRIP_BOTTOM_Y);
    expect(chest.box.top + chest.box.height).toBeLessThanOrEqual(CHEST_SAND_STRIP_BOTTOM_Y);
    for (const prop of [wreck, chest]) {
      expect(prop.order).toBeLessThan(layerById('starfish').order);
      for (const otherId of ['starfish', 'crab']) {
        expect(boxesOverlap(prop.box, layerById(otherId).box)).toBe(false);
      }
    }
    expect(boxesOverlap(wreck.box, chest.box)).toBe(false);
  });

  it('makes the wreck and the chest straddle the hinge between the lid window and the base window', () => {
    const { lid, base } = mare.windows;
    for (const prop of [layerById('relitto'), layerById('forziere')]) {
      expect(prop.box.top).toBeLessThan(lid.top + lid.height);
      expect(prop.box.top + prop.box.height).toBeGreaterThan(base.top);
    }
  });

  it('draws the chest right before the crab', () => {
    expect(layerById('forziere').order).toBe(layerById('crab').order - 1);
  });

  it('keeps the crab inside the base window with a margin', () => {
    const { base } = mare.windows;
    const crab = layerById('crab').box;
    expect(crab.left + crab.width).toBeLessThanOrEqual(base.left + base.width - BASE_MARGIN);
  });

  it('keeps the tall seaweed and the corals off the lid animals', () => {
    for (const propId of ['piante', 'coralli']) {
      for (const animalId of LID_ANIMAL_IDS) {
        expect(boxesOverlap(layerById(propId).box, layerById(animalId).box)).toBe(false);
      }
    }
  });
});
