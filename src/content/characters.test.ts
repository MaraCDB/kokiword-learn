import { describe, expect, it } from 'vitest';
import { isSceneAnimalId } from './characters';

describe('isSceneAnimalId', () => {
  it('accepts park and forest animals', () => {
    expect(isSceneAnimalId('cat')).toBe(true);
    expect(isSceneAnimalId('snake')).toBe(true);
  });

  it('rejects numbers and unknown ids', () => {
    expect(isSceneAnimalId('n3')).toBe(false);
    expect(isSceneAnimalId('')).toBe(false);
  });
});
