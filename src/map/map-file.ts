import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';
import { z } from 'zod';
import type { Board } from '@/types/map';
import { drawingsSchema } from '@/map/drawings';
import { createId } from '@/map/id';
import {
  drawingFromObject,
  drawingObjectSchema,
  drawingToObject,
  markerFromObject,
  markerObjectSchema,
  markerToObject,
} from '@/map/objects';
import { MAX_IMAGES, markersSchema } from '@/map/markers';
import { IMAGE_TYPES, MAX_IMAGE_BYTES, imageType } from '@/map/images';

/**
 * Файл карты `.bdomap` — zip: `map.json` и картинки в `images/`.
 * Схема объектов та же, что в базе (objects.ts). Координаты игровые,
 * чтобы файл не зависел от проекции и тайлов.
 */
export const MAP_FILE_EXTENSION = '.bdomap';
export const MAX_MAP_TITLE_LENGTH = 100;
const FORMAT = 'bdo-sieges-map';
const MAP_JSON = 'map.json';
const MAX_JSON_BYTES = 20 * 1024 * 1024;

const fileMarkerSchema = markerObjectSchema.extend({
  id: z.string(),
  images: z
    .array(z.string().regex(/^images\/[\w-]+\.(webp|png|jpg)$/))
    .max(MAX_IMAGES)
    .optional(),
});

const fileDrawingSchema = drawingObjectSchema.extend({ id: z.string() });

const mapFileSchema = z.object({
  format: z.literal(FORMAT),
  version: z.literal(1),
  title: z.string().max(MAX_MAP_TITLE_LENGTH),
  objects: z.array(z.discriminatedUnion('kind', [fileMarkerSchema, fileDrawingSchema])),
});

export type MapFile = z.infer<typeof mapFileSchema>;

/** Картинка, которую не нашли в хранилище, в файл не попадает. */
export async function packMap(
  board: Board,
  title: string,
  loadImage: (id: string) => Promise<Blob | undefined>,
): Promise<Uint8Array<ArrayBuffer>> {
  const files: Zippable = {};
  const objects: MapFile['objects'] = [];

  for (const marker of board.markers) {
    const paths: string[] = [];
    for (const id of marker.images ?? []) {
      const blob = await loadImage(id);
      const extension = blob && IMAGE_TYPES[blob.type];
      if (!blob || !extension) continue;
      const path = `images/${id}.${extension}`;
      // Картинки уже сжаты: кладём как есть.
      files[path] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }];
      paths.push(path);
    }
    objects.push({ id: marker.id, ...markerToObject(marker), images: paths.length ? paths : undefined });
  }
  objects.push(...board.drawings.map((d) => ({ id: d.id, ...drawingToObject(d) })));

  const file: MapFile = { format: FORMAT, version: 1, title, objects };
  files[MAP_JSON] = strToU8(JSON.stringify(file, null, 1));
  return new Uint8Array(zipSync(files));
}

export interface OpenedMap {
  title: string;
  board: Board;
  images: { id: string; blob: Blob }[];
}

/** Читает файл карты из недоверенного источника; `null`, если он повреждён. Картинки получают новые id. */
export function unpackMap(bytes: Uint8Array): OpenedMap | null {
  try {
    const json = unzipSync(bytes, {
      filter: (f) => f.name === MAP_JSON && f.originalSize <= MAX_JSON_BYTES,
    })[MAP_JSON];
    const file = mapFileSchema.parse(JSON.parse(strFromU8(json)));

    const wanted = new Set(file.objects.flatMap((o) => (o.kind === 'marker' ? (o.images ?? []) : [])));
    const contents = unzipSync(bytes, {
      filter: (f) => wanted.has(f.name) && f.originalSize <= MAX_IMAGE_BYTES,
    });

    const images: OpenedMap['images'] = [];
    const ids = new Map<string, string>();
    for (const [path, content] of Object.entries(contents)) {
      const type = imageType(content);
      if (!type) continue;
      const id = createId();
      ids.set(path, id);
      images.push({ id, blob: new Blob([new Uint8Array(content)], { type }) });
    }

    const markers: unknown[] = [];
    const drawings: unknown[] = [];
    // Id из файла не берём: карту могли открыть дважды.
    for (const object of file.objects) {
      if (object.kind === 'marker') {
        const paths = object.images?.flatMap((path) => ids.get(path) ?? []);
        markers.push(markerFromObject(object, createId(), paths));
      } else {
        drawings.push(drawingFromObject(object, createId()));
      }
    }

    // Типы, цвета и прочее проверяются теми же схемами, что и всё остальное на карте.
    return {
      title: file.title,
      board: { markers: markersSchema.parse(markers), drawings: drawingsSchema.parse(drawings) },
      images,
    };
  } catch {
    return null;
  }
}
