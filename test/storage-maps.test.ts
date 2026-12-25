import { IDBFactory } from 'fake-indexeddb';
import { strToU8, zipSync } from 'fflate';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Модули помнят открытую базу и загрузку, поэтому на каждый тест — своя база и свежие модули. */
async function setup(local: Record<string, string> = {}) {
  const values = new Map(Object.entries(local));
  vi.stubGlobal('indexedDB', new IDBFactory());
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  });
  vi.resetModules();
  return {
    db: await import('@/app/db'),
    images: await import('@/app/image-store'),
    maps: await import('@/app/map-store'),
    files: await import('@/app/open-map-file'),
  };
}

const marker = {
  id: 'm00000000000001',
  type: 2,
  position: { lat: -10, lng: 10 },
  color: 1,
  icon: 'icon-empty',
  tooltip: 'a',
  draggable: true,
};
const picture = () => new Blob([new Uint8Array([1])], { type: 'image/png' });

describe('map storage', () => {
  beforeEach(() => vi.useRealTimers());

  it('turns the single map of older versions into the first map, once', async () => {
    const { maps } = await setup({ 'bdo-sieges:markers': JSON.stringify([marker]) });
    const loaded = await maps.loadMaps();
    expect(loaded.current.markers).toEqual([marker]);
    await maps.loadMaps();
    expect(await maps.readMaps()).toHaveLength(1);
  });

  it('drops broken records one by one and keeps the rest of the map', async () => {
    const { db, maps } = await setup();
    await db.run('maps', 'readwrite', (store) =>
      store.put({ id: 'x', title: 'T', created: 1, markers: [marker, { id: 'bad' }], drawings: 'bad' }),
    );
    expect(await maps.readMaps()).toEqual([{ id: 'x', title: 'T', created: 1, markers: [marker], drawings: [] }]);
  });

  it('opens the map that was open last', async () => {
    const { maps } = await setup({ 'bdo-sieges:current-map': JSON.stringify('b') });
    await maps.saveMap({ ...maps.newMap('first'), id: 'a', created: 1 });
    await maps.saveMap({ ...maps.newMap('second'), id: 'b', created: 2 });
    expect((await maps.loadMaps()).current.title).toBe('second');
  });

  it('deletes only the screenshots no marker refers to and that were there before the load', async () => {
    const { images } = await setup();
    await images.saveImage('used', picture());
    await images.saveImage('orphan', picture());
    const before = Date.now() + 1;
    vi.useFakeTimers({ toFake: ['Date'], now: before + 1 });
    await images.saveImage('just-added', picture());

    await images.pruneImages(new Set(['used']), before);
    expect(await images.loadImage('used')).toBeDefined();
    expect(await images.loadImage('orphan')).toBeUndefined();
    expect(await images.loadImage('just-added')).toBeDefined();
  });

  it('reads a map file and rejects what is not one', async () => {
    const { files } = await setup();
    const json = { format: 'bdo-sieges-map', version: 1, title: 'From a file', objects: [] };
    const good = new File([zipSync({ 'map.json': strToU8(JSON.stringify(json)) })], 'a.bdomap');
    expect(await files.openMapFile(good)).toEqual({ title: 'From a file', board: { markers: [], drawings: [] } });
    expect(await files.openMapFile(new File(['nonsense'], 'b.bdomap'))).toBeNull();
    expect(files.isMapFile(new File([], 'C.BDOMAP'))).toBe(true);
    expect(files.isMapFile(new File([], 'c.zip'))).toBe(false);
  });
});
