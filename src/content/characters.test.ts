import { describe, expect, it } from 'vitest';
import { isSceneAnimalId } from './characters';

describe('isSceneAnimalId', () => {
  it('accepts park, forest and sea animals', () => {
    expect(isSceneAnimalId('cat')).toBe(true);
    expect(isSceneAnimalId('snake')).toBe(true);
    expect(isSceneAnimalId('crab')).toBe(true);
    expect(isSceneAnimalId('owl')).toBe(true);
  });

  it('rejects numbers and unknown ids', () => {
    expect(isSceneAnimalId('n3')).toBe(false);
    expect(isSceneAnimalId('')).toBe(false);
  });
});
