import { describe, expect, it } from 'vitest';
import { migrateLegacyStorage } from '@/lib/legacy-storage';

const memory = (init: Record<string, string>) => {
  const m = new Map(Object.entries(init));
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe('legacy storage', () => {
  it('copies old keys under the project prefix and keeps the originals', () => {
    const s = memory({ markers: '[1]', 'show-nodes': 'false' });
    migrateLegacyStorage(s);
    expect(Object.fromEntries(s.m)).toEqual({
      markers: '[1]',
      'show-nodes': 'false',
      'bdo-sieges:markers': '[1]',
      'bdo-sieges:show-nodes': 'false',
    });
  });

  it('never overwrites newer values', () => {
    const s = memory({ markers: '[1]', 'bdo-sieges:markers': '[]' });
    migrateLegacyStorage(s);
    expect(s.getItem('bdo-sieges:markers')).toBe('[]');
  });
});
