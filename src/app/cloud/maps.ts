import { z } from 'zod';
import type { Board } from '@/types/map';
import { pb } from '@/app/cloud/client';
import { createObject, readObjects, stampOf } from '@/app/cloud/objects';
import { inParallel } from '@/app/cloud/parallel';
import { createId } from '@/map/id';
import { boardItems, type Item } from '@/map/sync';

export const mapSchema = z.object({
  id: z.string(),
  owner: z.string(),
  title: z.string(),
  visibility: z.enum(['private', 'link', 'public']),
});

export type CloudMap = z.infer<typeof mapSchema>;
export type Visibility = CloudMap['visibility'];

export const MAP_PARAM = 'map';

export async function listMaps(owner: string): Promise<CloudMap[]> {
  const records = await pb
    .collection('maps')
    .getFullList({ filter: pb.filter('owner = {:owner}', { owner }), sort: 'created' });
  return records.flatMap((record) => mapSchema.safeParse(record).data ?? []);
}

export async function readMap(id: string): Promise<CloudMap & { board: Board; stamps: Map<string, string> }> {
  const record = await pb.collection('maps').getOne(id, { query: { mapId: id } });
  const { board, stamps } = await readObjects(id);
  // Пустой ключ — сама карта.
  stamps.set('', stampOf(record));
  return { ...mapSchema.parse(record), board, stamps };
}

/** Копирует карту на сервер и возвращает id копии; при ошибке на полпути недоделанную убирает. */
export async function uploadMap(owner: string, title: string, board: Board): Promise<string> {
  const map = await pb.collection('maps').create({ owner, title, visibility: 'private' });
  try {
    // Свои id записям: один и тот же файл можно загрузить дважды.
    const create = (item: Item) => createObject(map.id, createId(), item, true);
    const items = boardItems(board);
    await inParallel(
      items.filter((item) => item.kind === 'marker'),
      create,
    );
    // Фигуры по одной: порядок создания — это порядок наложения.
    for (const item of items.filter((item) => item.kind === 'drawing')) await create(item);
  } catch (error) {
    await pb
      .collection('maps')
      .delete(map.id)
      .catch(() => {});
    throw error;
  }
  return map.id;
}

export async function setVisibility(id: string, visibility: Visibility) {
  await pb.collection('maps').update(id, { visibility });
}

export async function deleteMap(id: string) {
  await pb.collection('maps').delete(id);
}

export const mapLink = (id: string) => {
  const url = new URL(location.href);
  url.search = `?${MAP_PARAM}=${id}`;
  url.hash = '';
  return url.href;
};
