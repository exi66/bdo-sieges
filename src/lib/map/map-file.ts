import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';
import { z } from 'zod';
import type { Board, Drawing, UserMarker } from '@/types/map';
import { gameToLatLng, latLngToGame } from '@/lib/map/coordinates';
import { drawingsSchema, roundPoint } from '@/lib/map/drawings';
import { MAX_BODY_LENGTH, MAX_IMAGES, MAX_TITLE_LENGTH, createId, markersSchema } from '@/lib/map/markers';
import { IMAGE_TYPES, MAX_IMAGE_BYTES, createImageId, imageType } from '@/lib/map/images';

/**
 * Файл карты `.bdomap` — zip: `map.json` и картинки в `images/`.
 * Схема объектов (`kind`, `data`, `title`, `body`, `images`) та же, что будет в базе. Координаты игровые,
 * чтобы файл не зависел от проекции и тайлов.
 */
export const MAP_FILE_EXTENSION = '.bdomap';
export const MAX_MAP_TITLE_LENGTH = 100;
const FORMAT = 'bdo-sieges-map';
const MAP_JSON = 'map.json';
const MAX_JSON_BYTES = 20 * 1024 * 1024;

const pointSchema = z.tuple([z.number(), z.number()]);

const markerObjectSchema = z.object({
  id: z.string(),
  kind: z.literal('marker'),
  data: z.object({
    type: z.number(),
    x: z.number(),
    y: z.number(),
    color: z.number().nullish(),
    icon: z.string().nullish(),
    label: z.string().optional(),
    draggable: z.boolean().optional(),
  }),
  title: z.string().max(MAX_TITLE_LENGTH).optional(),
  body: z.string().max(MAX_BODY_LENGTH).optional(),
  images: z
    .array(z.string().regex(/^images\/[\w-]+\.(webp|png|jpg)$/))
    .max(MAX_IMAGES)
    .optional(),
});

const drawingObjectSchema = z.object({
  id: z.string(),
  kind: z.literal('drawing'),
  data: z.object({
    type: z.string(),
    color: z.number(),
    size: z.number(),
    points: z.array(pointSchema),
    text: z.string().optional(),
  }),
});

const mapFileSchema = z.object({
  format: z.literal(FORMAT),
  version: z.literal(1),
  title: z.string().max(MAX_MAP_TITLE_LENGTH),
  objects: z.array(z.discriminatedUnion('kind', [markerObjectSchema, drawingObjectSchema])),
});

export type MapFile = z.infer<typeof mapFileSchema>;

/** Id объекта в файле: 15 символов, как у записей PocketBase. */
const objectId = (prefix: 'm' | 'd', id: number) => prefix + String(id).padStart(14, '0');

function markerToObject(m: UserMarker, imagePaths: string[]): MapFile['objects'][number] {
  const { x, y } = latLngToGame(m.position);
  return {
    id: objectId('m', m.id),
    kind: 'marker',
    data: {
      type: m.type,
      x: Math.round(x),
      y: Math.round(y),
      color: m.color,
      icon: m.icon,
      label: m.tooltip,
      draggable: m.draggable === true,
    },
    title: m.title || undefined,
    body: m.body || undefined,
    images: imagePaths.length ? imagePaths : undefined,
  };
}

function drawingToObject(d: Drawing): MapFile['objects'][number] {
  const points = d.points.map(([lat, lng]): [number, number] => {
    const { x, y } = latLngToGame({ lat, lng });
    return [Math.round(x), Math.round(y)];
  });
  return {
    id: objectId('d', d.id),
    kind: 'drawing',
    data: { type: d.type, color: d.color, size: d.size, points, text: d.text },
  };
}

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
    objects.push(markerToObject(marker, paths));
  }
  objects.push(...board.drawings.map(drawingToObject));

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
      const id = createImageId();
      ids.set(path, id);
      images.push({ id, blob: new Blob([new Uint8Array(content)], { type }) });
    }

    const markers: unknown[] = [];
    const drawings: unknown[] = [];
    for (const object of file.objects) {
      if (object.kind === 'marker') {
        const { x, y, label, ...data } = object.data;
        markers.push({
          ...data,
          id: createId(markers as { id: number }[]),
          position: gameToLatLng({ x, y }),
          tooltip: label,
          title: object.title,
          body: object.body,
          images: object.images?.flatMap((path) => ids.get(path) ?? []),
        });
      } else {
        const points = object.data.points.map(([x, y]) => {
          const { lat, lng } = gameToLatLng({ x, y });
          return roundPoint([lat, lng]);
        });
        drawings.push({ ...object.data, points, id: createId(drawings as { id: number }[]) });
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
