import { z } from 'zod';
import type { Board } from '@/types/map';
import { run } from '@/app/db';
import { storedDrawingsSchema } from '@/map/drawings';
import { pruneImages } from '@/app/image-store';
import { readAllUnsent } from '@/app/outbox';
import { createId } from '@/map/id';
import { storedMarkersSchema } from '@/map/markers';
import { readStored, writeStored } from '@/lib/storage';

export interface SavedMap extends Board {
  id: string;
  title: string;
  created: number;
}

const CURRENT_KEY = 'current-map';

// Битые записи отбрасываются по одной, как раньше в localStorage.
const savedMapSchema = z.object({
  id: z.string(),
  title: z.string().catch(''),
  created: z.number().catch(0),
  markers: storedMarkersSchema.catch([]),
  drawings: storedDrawingsSchema.catch([]),
});

export const newMap = (title = '', board: Board = { markers: [], drawings: [] }): SavedMap => ({
  ...board,
  id: createId(),
  title,
  created: Date.now(),
});

export async function saveMap(map: SavedMap): Promise<void> {
  await run('maps', 'readwrite', (store) => store.put(map));
}

export async function readMaps(): Promise<SavedMap[]> {
  const records = await run('maps', 'readonly', (store) => store.getAll());
  return records.flatMap((record) => savedMapSchema.safeParse(record).data ?? []).sort((a, b) => a.created - b.created);
}

export async function removeMap(id: string): Promise<void> {
  await run('maps', 'readwrite', (store) => store.delete(id));
}

export const rememberCurrentMap = (id: string) => writeStored(CURRENT_KEY, id);

let loading: Promise<{ maps: SavedMap[]; current: SavedMap }> | null = null;

async function load() {
  const started = Date.now();
  const maps = await readMaps();
  if (!maps.length) {
    // Первый запуск: карта, лежавшая в localStorage, переезжает сюда. Там она остаётся запасной копией.
    const first = newMap('', {
      markers: readStored('markers', storedMarkersSchema) ?? [],
      drawings: readStored('drawings', storedDrawingsSchema) ?? [],
    });
    await saveMap(first);
    maps.push(first);
  }
  const currentId = readStored(CURRENT_KEY, z.string());
  const current = maps.find((map) => map.id === currentId) ?? maps[0];

  // Картинки из недошедших правок облачной карты тоже нужны: на сервере их ещё нет.
  void readAllUnsent()
    .then((unsent) => {
      const boards = [...maps, ...unsent.map((entry) => entry.board)];
      const used = new Set(boards.flatMap((board) => board.markers.flatMap((marker) => marker.images ?? [])));
      return pruneImages(used, started);
    })
    .catch(() => {});
  return { maps, current };
}

/** Один раз на страницу: StrictMode вызывает эффекты дважды, а переносить старую карту нужно один раз. */
export const loadMaps = () => (loading ??= load());
