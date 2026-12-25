import { z } from 'zod';
import type { Board } from '@/types/map';
import { pb } from '@/app/cloud/client';
import { imageIdOf, loadImage, rememberImages, requireImage, serverName } from '@/app/cloud/images';
import { storedDrawingsSchema } from '@/map/drawings';
import { IMAGE_TYPES } from '@/map/images';
import { storedMarkersSchema } from '@/map/markers';
import {
  drawingFromObject,
  drawingObjectSchema,
  drawingToObject,
  markerFromObject,
  markerObjectSchema,
  markerToObject,
} from '@/map/objects';
import type { Item } from '@/map/sync';

// Пустые поля PocketBase отдаёт пустой строкой.
const recordSchema = z.discriminatedUnion('kind', [
  markerObjectSchema.extend({ id: z.string(), images: z.array(z.string()).catch([]) }),
  drawingObjectSchema.extend({ id: z.string() }),
]);

/** Записи чужой или своей карты; испорченные пропускаются по одной. */
export function boardFromRecords(records: unknown[]): Board {
  const markers: unknown[] = [];
  const drawings: unknown[] = [];
  for (const record of records) {
    const object = recordSchema.safeParse(record).data;
    if (!object) continue;
    if (object.kind === 'marker') {
      rememberImages(object.id, object.images);
      markers.push(markerFromObject(object, object.id, object.images.map(imageIdOf)));
    } else {
      drawings.push(drawingFromObject(object, object.id));
    }
  }
  return { markers: storedMarkersSchema.parse(markers), drawings: storedDrawingsSchema.parse(drawings) };
}

/** Время последней правки записи: по нему отличают запоздавшее событие от нового. */
export const stampOf = (record: unknown) => (record as { updated?: string }).updated ?? '';

export interface ServerBoard {
  board: Board;
  stamps: Map<string, string>;
}

export async function readObjects(mapId: string): Promise<ServerBoard> {
  const records = await pb.collection('objects').getFullList({
    filter: pb.filter('map = {:map}', { map: mapId }),
    sort: 'created',
    // Без него карта, открытая по ссылке, объектов не отдаёт.
    query: { mapId },
  });
  return { board: boardFromRecords(records), stamps: new Map(records.map((r) => [r.id, stampOf(r)])) };
}

const fields = (item: Item) => {
  if (item.kind === 'drawing') return drawingToObject(item.value);
  const object = markerToObject(item.value);
  // Пустая строка, а не пропуск: иначе стёртый текст остался бы на сервере.
  return { ...object, title: object.title ?? '', body: object.body ?? '' };
};

const imagesOf = (item: Item) => (item.kind === 'marker' ? (item.value.images ?? []) : []);

/** С `strict` непрочитанная картинка — ошибка, без него она пропускается. */
async function imageFiles(ids: string[], strict = false) {
  const files: File[] = [];
  for (const id of ids) {
    const blob = strict ? await requireImage(id) : await loadImage(id);
    const extension = blob && IMAGE_TYPES[blob.type];
    if (blob && extension) files.push(new File([blob], `${id}.${extension}`, { type: blob.type }));
  }
  return files;
}

export async function createObject(mapId: string, id: string, item: Item, strict = false) {
  const record = await pb
    .collection('objects')
    .create({ id, map: mapId, ...fields(item), images: await imageFiles(imagesOf(item), strict) });
  rememberImages(record.id, record.images ?? []);
  return stampOf(record);
}

export async function updateObject(id: string, before: Item, after: Item) {
  const added = imagesOf(after).filter((image) => !imagesOf(before).includes(image));
  const removed = imagesOf(before).filter((image) => !imagesOf(after).includes(image));
  // Отмена может вернуть картинку: пока она на сервере, берём копию себе.
  for (const image of removed) await loadImage(image);
  const { kind: _, ...changes } = fields(after);
  const record = await pb.collection('objects').update(id, {
    ...changes,
    ...(added.length && { 'images+': await imageFiles(added) }),
    ...(removed.length && { 'images-': removed.flatMap((image) => serverName(id, image) ?? []) }),
  });
  rememberImages(record.id, record.images ?? []);
  return stampOf(record);
}

export async function deleteObject(id: string, item: Item) {
  for (const image of imagesOf(item)) await loadImage(image);
  await pb.collection('objects').delete(id);
}
