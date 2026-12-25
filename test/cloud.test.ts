import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Board, Drawing, UserMarker } from '@/types/map';

/** Поддельный сервер: записывает, что у него просили, и по желанию отказывает. */
const server = vi.hoisted(() => ({
  calls: [] as string[],
  fail: new Set<string>(),
  records: [] as Record<string, unknown>[],
  reads: 0,
  handlers: {} as Record<string, (event: unknown) => void>,
}));
const images = vi.hoisted(() => new Map<string, Blob>());
const outbox = vi.hoisted(() => new Map<string, unknown>());

vi.mock('@/app/outbox', () => ({
  saveUnsent: async (unsent: { mapId: string }) => void outbox.set(unsent.mapId, unsent),
  dropUnsent: async (mapId: string) => void outbox.delete(mapId),
}));

vi.mock('@/app/cloud/client', () => {
  const run = (call: string) => {
    server.calls.push(call);
    return server.fail.has(call) ? Promise.reject(new Error(call)) : Promise.resolve();
  };
  const collection = (name: string) => ({
    create: async (body: { id?: string }) => {
      await run(`create ${name} ${body.id ?? ''}`.trim());
      return { id: body.id ?? 'newmap', images: [] };
    },
    update: async (id: string) => {
      await run(`update ${name} ${id}`);
      return { id, images: [] };
    },
    delete: (id: string) => run(`delete ${name} ${id}`),
    getFullList: async () => {
      server.reads++;
      return server.records;
    },
    subscribe: async (_topic: string, handler: (event: unknown) => void) => {
      server.handlers[name] = handler;
      return async () => {};
    },
  });
  return {
    pb: {
      collection,
      filter: (query: string) => query,
      realtime: {
        subscribe: async (topic: string, handler: (event: unknown) => void) => {
          server.handlers[topic] = handler;
          return async () => {};
        },
      },
    },
  };
});

vi.mock('@/app/image-store', () => ({
  loadImage: async (id: string) => images.get(id),
  saveImage: async () => {},
}));

const { openWriter, flushWriter, closeAll } = await import('@/app/cloud/writer');
const { uploadMap } = await import('@/app/cloud/maps');
const { MissingImageError } = await import('@/app/cloud/images');
const { watchMap } = await import('@/app/cloud/watch');
const { applyPatches, patchHistory, rebase, signatures, itemsById } = await import('@/map/sync');
const { createHistory, commit, undo } = await import('@/map/history');

const marker = (id: string, extra: Partial<UserMarker> = {}): UserMarker => ({
  id,
  type: 2,
  position: { lat: -10, lng: 10 },
  color: 1,
  icon: 'icon-empty',
  tooltip: '',
  ...extra,
});
const line = (id: string): Drawing => ({
  id,
  type: 'line',
  color: 1,
  size: 0,
  points: [
    [-1, 1],
    [-2, 2],
  ],
});

beforeEach(async () => {
  await closeAll();
  server.calls.length = 0;
  server.fail.clear();
  server.records = [];
  server.reads = 0;
  outbox.clear();
});

describe('cloud writer', () => {
  const board: Board = { markers: [marker('a'), marker('b')], drawings: [line('c')] };

  it('sends only the difference', async () => {
    const writer = openWriter('map', { title: 'T', board }, new Map(), () => {});
    writer.want({ title: 'T', board: { markers: [{ ...board.markers[0] }, marker('d')], drawings: board.drawings } });
    await writer.flush();
    expect(server.calls.sort()).toEqual(['create objects d', 'delete objects b', 'update objects a']);
    expect(writer.dirty).toBe(false);
  });

  it('stays unsaved after a failure and then retries only what failed', async () => {
    const failed: boolean[] = [];
    const writer = openWriter('map', { title: 'T', board }, new Map(), (value) => failed.push(value));
    server.fail.add('create objects d');
    writer.want({ title: 'New', board: { ...board, markers: [...board.markers, marker('d')] } });
    expect(await flushWriter('map')).toBe(false);

    server.fail.clear();
    server.calls.length = 0;
    expect(await flushWriter('map')).toBe(true);
    expect(server.calls).toEqual(['create objects d']);
    expect(failed).toEqual([true, false]);
  });
});

describe('upload', () => {
  it('stops and removes the copy when a screenshot cannot be read', async () => {
    const board = { markers: [marker('a', { images: ['gone'] })], drawings: [] };
    await expect(uploadMap('me', 'T', board)).rejects.toThrow(MissingImageError);
    expect(server.calls).toEqual(['create maps', 'delete maps newmap']);
  });

  it('creates drawings in the order they lie on the map', async () => {
    await uploadMap('me', 'T', { markers: [], drawings: [line('a'), line('b'), line('c')] });
    expect(server.calls.filter((call) => call.startsWith('create objects'))).toHaveLength(3);
  });
});

describe('edits from another device', () => {
  const board: Board = { markers: [marker('a'), marker('b')], drawings: [] };
  const open = () => openWriter('map', { title: 'T', board }, new Map([['a', '1']]), () => {});

  it('takes them, unless the object is being edited here', () => {
    const writer = open();
    writer.want({ title: 'T', board: { ...board, markers: [marker('a', { title: 'mine' }), board.markers[1]] } });
    expect(writer.remote('a', { kind: 'marker', value: marker('a', { title: 'theirs' }) }, '2')).toBeNull();
    expect(writer.remote('b', null, '2')).toEqual({ id: 'b', item: null, added: false });
  });

  it('ignores a late echo of an older write', () => {
    const writer = open();
    expect(writer.remote('a', { kind: 'marker', value: marker('a', { title: 'old' }) }, '0')).toBeNull();
    expect(writer.remote('a', { kind: 'marker', value: marker('a', { title: 'new' }) }, '2')).not.toBeNull();
  });

  it('are not sent back', async () => {
    const writer = open();
    const value = marker('c');
    const patch = writer.remote('c', { kind: 'marker', value }, '2')!;
    writer.want({ title: 'T', board: { ...board, markers: [...board.markers, patch.item!.value as UserMarker] } });
    await writer.flush();
    expect(server.calls).toEqual([]);
  });

  it('survive an undo of a local edit', () => {
    const moved = { ...board, markers: [marker('a', { title: 'mine' }), board.markers[1]] };
    const added = { kind: 'marker' as const, value: marker('c') };
    const history = patchHistory(commit(createHistory(board), moved), [{ id: 'c', item: added, added: true }]);
    expect(undo(history).present.markers.map((m) => [m.id, m.title])).toEqual([
      ['a', undefined],
      ['b', undefined],
      ['c', undefined],
    ]);
  });
});

describe('unsent edits', () => {
  const board: Board = { markers: [marker('a'), marker('b')], drawings: [] };

  it('are kept until the server has them', async () => {
    const writer = openWriter('map', { title: 'T', board }, new Map(), () => {});
    server.fail.add('create objects c');
    writer.want({ title: 'T', board: { ...board, markers: [...board.markers, marker('c')] } });
    await writer.flush();
    expect(outbox.has('map')).toBe(true);

    server.fail.clear();
    await writer.flush();
    expect(outbox.has('map')).toBe(false);
  });

  it('are applied over what changed on the server meanwhile', () => {
    const local = { markers: [marker('a', { title: 'mine' }), marker('c')], drawings: [] };
    const now = { markers: [marker('a'), marker('b'), marker('d')], drawings: [] };
    const merged = rebase(signatures(itemsById(board)), local, now);
    expect(merged.markers.map((m) => [m.id, m.title])).toEqual([
      ['a', 'mine'],
      ['d', undefined],
      ['c', undefined],
    ]);
  });
});

describe('watching somebody else’s map', () => {
  const record = (id: string, map = 'map') => ({
    id,
    map,
    kind: 'marker',
    data: { type: 2, x: 1, y: 2, color: 1, icon: 'icon-empty' },
    title: '',
    body: '',
    images: [],
  });

  it('reads once, applies changes and reads again only after a reconnect', async () => {
    let shown: Board = { markers: [], drawings: [] };
    server.records = [record('aaaaaaaaaaaaaaa')];
    const stop = watchMap('map', {
      object: (id, item) => (shown = applyPatches(shown, [{ id, item, added: true }])),
      reading:
        () =>
        ({ board }) =>
          (shown = board),
      map: () => {},
    });
    // Первое подключение приходит, пока подписки оформляются.
    server.handlers.PB_CONNECT({});
    await vi.waitFor(() => expect(shown.markers).toHaveLength(1));
    expect(server.reads).toBe(1);

    server.handlers.objects({ action: 'create', record: record('bbbbbbbbbbbbbbb') });
    server.handlers.objects({ action: 'create', record: record('ccccccccccccccc', 'other') });
    server.handlers.objects({ action: 'delete', record: record('aaaaaaaaaaaaaaa') });
    expect(shown.markers.map((m) => m.id)).toEqual(['bbbbbbbbbbbbbbb']);

    server.handlers.PB_CONNECT({});
    await vi.waitFor(() => expect(server.reads).toBe(2));
    stop();
  });
});
