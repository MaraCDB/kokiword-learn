import { describe, expect, it } from 'vitest';
import { createHintMemory } from './hint-memory';

describe('createHintMemory', () => {
  it('starts not done and stays done once marked', () => {
    const memory = createHintMemory();
    expect(memory.done).toBe(false);
    memory.markDone();
    expect(memory.done).toBe(true);
    memory.markDone();
    expect(memory.done).toBe(true);
  });

  it('is not shared between two memories', () => {
    const first = createHintMemory();
    const second = createHintMemory();
    first.markDone();
    expect(second.done).toBe(false);
  });
});
