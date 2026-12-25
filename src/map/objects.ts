import { z } from 'zod';
import type { Drawing, UserMarker } from '@/types/map';
import { gameToLatLng, latLngToGame } from '@/map/coordinates';
import { roundPoint } from '@/map/drawings';
import { MAX_BODY_LENGTH, MAX_TITLE_LENGTH } from '@/map/markers';

/**
 * Объект карты так, как он лежит в файле `.bdomap` и в базе: `kind`, `data` в игровых координатах и, у маркера,
 * `title`, `body`, картинки. Сами картинки в файле — пути, в базе — файлы записи.
 */
export const markerObjectSchema = z.object({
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
});

export const drawingObjectSchema = z.object({
  kind: z.literal('drawing'),
  data: z.object({
    type: z.string(),
    color: z.number(),
    size: z.number(),
    points: z.array(z.tuple([z.number(), z.number()])),
    text: z.string().optional(),
  }),
});

export type MarkerObject = z.infer<typeof markerObjectSchema>;
export type DrawingObject = z.infer<typeof drawingObjectSchema>;

export function markerToObject(m: UserMarker): MarkerObject {
  const { x, y } = latLngToGame(m.position);
  return {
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
  };
}

export function drawingToObject(d: Drawing): DrawingObject {
  const points = d.points.map(([lat, lng]): [number, number] => {
    const { x, y } = latLngToGame({ lat, lng });
    return [Math.round(x), Math.round(y)];
  });
  return { kind: 'drawing', data: { type: d.type, color: d.color, size: d.size, points, text: d.text } };
}

/** Заготовка маркера из объекта: типы, цвета и прочее проверяет затем `markerSchema`. */
export function markerFromObject({ data, title, body }: MarkerObject, id: string, images?: string[]) {
  const { x, y, label, ...rest } = data;
  return { ...rest, id, position: gameToLatLng({ x, y }), tooltip: label, title, body, images };
}

/** Заготовка фигуры из объекта: проверяет её затем `drawingSchema`. */
export function drawingFromObject({ data }: DrawingObject, id: string) {
  const points = data.points.map(([x, y]) => {
    const { lat, lng } = gameToLatLng({ x, y });
    return roundPoint([lat, lng]);
  });
  return { ...data, points, id };
}
