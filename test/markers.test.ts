import { describe, expect, it } from 'vitest';
import { markersSchema, storedMarkersSchema } from '@/map/markers';
import { decodeShareCode } from '@/map/share-code';
import { encodeShareCode } from './encode-share-code';
import type { Drawing, UserMarker } from '@/types/map';

const marker: UserMarker = {
  id: 'm00000000000001',
  type: 2,
  position: { lat: -140, lng: 140 },
  color: 5,
  icon: 'icon-crown',
  tooltip: 'Форт <1>',
  draggable: true,
};

describe('markers', () => {
  it('fills optional fields', () => {
    const bare = { id: 'm00000000000001', type: 0, position: { lat: 0, lng: 0 } };
    expect(markersSchema.parse([bare])).toEqual([{ ...bare, color: null, icon: null, tooltip: '', draggable: false }]);
  });

  it('gives the numeric ids of older versions new ones', () => {
    const [parsed] = markersSchema.parse([{ ...marker, id: 1700000000000 }]);
    expect(parsed.id).toMatch(/^[a-z0-9]{15}$/);
  });

  it('rejects a whole import with a broken entry but keeps the good stored ones', () => {
    const broken = [{ ...marker, color: 41 }, { ...marker, icon: 'x' }, { ...marker, type: 3 }, null];
    for (const item of broken) expect(markersSchema.safeParse([marker, item]).success).toBe(false);
    expect(storedMarkersSchema.parse([...broken, marker])).toEqual([marker]);
  });
});

const drawing: Drawing = {
  id: 'd00000000000002',
  type: 'arrow',
  color: 8,
  size: 1,
  points: [
    [-140, 140],
    [-141.5, 142],
  ],
};

describe('share code', () => {
  const markersOnly = { markers: [marker], drawings: [] };

  it('keeps the v2 format for a map without drawings', async () => {
    const code = await encodeShareCode(markersOnly);
    expect(code.startsWith('v2.')).toBe(true);
    expect(await decodeShareCode(code)).toEqual(markersOnly);
  });

  it('round-trips drawings', async () => {
    const board = { markers: [marker], drawings: [drawing] };
    const code = await encodeShareCode(board);
    expect(code.startsWith('v3.')).toBe(true);
    expect(await decodeShareCode(code)).toEqual(board);
  });

  it('reads codes of the first format', async () => {
    expect(await decodeShareCode(btoa(encodeURIComponent(JSON.stringify([marker]))))).toEqual(markersOnly);
  });

  it('returns null for garbage and broken drawings', async () => {
    expect(await decodeShareCode('v2.nonsense')).toBeNull();
    expect(await decodeShareCode('nonsense')).toBeNull();
    const broken = await encodeShareCode({ markers: [], drawings: [{ ...drawing, color: 99 }] });
    expect(await decodeShareCode(broken)).toBeNull();
  });
});
