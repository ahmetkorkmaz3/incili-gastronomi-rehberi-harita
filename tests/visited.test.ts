import { describe, it, expect } from 'vitest';
import { loadVisited, saveVisited, toggleVisited } from '../src/visited';

const memory = () => {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};

describe('visited', () => {
  it('keeps the marks between visits', () => {
    const store = memory();
    const ids = loadVisited(store);
    expect(toggleVisited(ids, 'a')).toBe(true);
    toggleVisited(ids, 'b');
    expect(toggleVisited(ids, 'b')).toBe(false);
    saveVisited(ids, store);
    expect([...loadVisited(store)]).toEqual(['a']);
  });

  it('starts empty when the stored value is broken', () => {
    expect(loadVisited({ getItem: () => '{not json' }).size).toBe(0);
    expect(loadVisited({ getItem: () => '{"a":1}' }).size).toBe(0);
  });

  it('does not fail when the browser refuses to store', () => {
    expect(() => saveVisited(new Set(['a']), { setItem: () => { throw new Error('full'); } })).not.toThrow();
  });
});
