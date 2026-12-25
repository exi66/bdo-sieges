import { z } from 'zod';
import type { Drawing, MapPoint } from '@/types/map';
import { COLOR_COUNT } from '@/map/constants';
import { idSchema } from '@/map/id';

/** Толщина линии и кегль текста в экранных пикселях: не меняются с зумом. */
export const STROKE_WIDTHS = [2, 4, 6, 10, 14] as const;
// Обычный (DEFAULT_SIZE) — как подпись маркера.
export const TEXT_SIZES = [10, 12, 16, 22, 30] as const;
export const DEFAULT_SIZE = 1;
/** Игровой жёлтый: хорошо виден на карте. */
export const DEFAULT_DRAW_COLOR = 18;
export const MAX_TEXT_LENGTH = 80;
const MAX_POINTS = 5000;

export const strokeWidth = (d: Pick<Drawing, 'type' | 'size'>) =>
  STROKE_WIDTHS[d.size] * (d.type === 'highlight' ? 4 : 1);

const drawingSchema: z.ZodType<Drawing> = z.object({
  id: idSchema,
  type: z.enum(['pen', 'highlight', 'line', 'arrow', 'rect', 'circle', 'text']),
  color: z.number().int().min(1).max(COLOR_COUNT),
  size: z
    .number()
    .int()
    .min(0)
    .max(STROKE_WIDTHS.length - 1),
  points: z
    .array(z.tuple([z.number(), z.number()]))
    .min(1)
    .max(MAX_POINTS),
  text: z.string().max(MAX_TEXT_LENGTH).optional(),
});

/** Массив фигур целиком: любая ошибка отклоняет весь список (импорт). */
export const drawingsSchema = z.array(drawingSchema);

/** Сохранённые фигуры: битые записи отбрасываются по одной. */
export const storedDrawingsSchema = z.array(z.unknown()).transform((items) =>
  items.flatMap((item) => {
    const result = drawingSchema.safeParse(item);
    return result.success ? [result.data] : [];
  }),
);

/** 0.001 единицы карты — четверть пикселя на максимальном зуме; зато код экспорта короче. */
export const roundPoint = ([lat, lng]: MapPoint): MapPoint => [
  Math.round(lat * 1000) / 1000,
  Math.round(lng * 1000) / 1000,
];

export interface Pixel {
  x: number;
  y: number;
}

function segmentDistance(p: Pixel, a: Pixel, b: Pixel) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = dx * dx + dy * dy;
  const t = length ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length)) : 0;
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

const pathDistance = (p: Pixel, path: Pixel[]) =>
  path.length === 1
    ? Math.hypot(p.x - path[0].x, p.y - path[0].y)
    : Math.min(...path.slice(1).map((b, i) => segmentDistance(p, path[i], b)));

/** Задевает ли точка экрана фигуру (для ластика). `project` переводит точку карты в экранную. */
export function hitDrawing(d: Drawing, at: Pixel, project: (p: MapPoint) => Pixel, tolerance = 6): boolean {
  const points = d.points.map(project);
  const [a, b = points[0]] = points;

  if (d.type === 'text') {
    const size = TEXT_SIZES[d.size];
    const halfWidth = ((d.text?.length ?? 0) * size * 0.6) / 2;
    return Math.abs(at.x - a.x) <= halfWidth + tolerance && Math.abs(at.y - a.y) <= size / 2 + tolerance;
  }

  const reach = tolerance + strokeWidth(d) / 2;
  if (d.type === 'circle') {
    return Math.abs(Math.hypot(at.x - a.x, at.y - a.y) - Math.hypot(b.x - a.x, b.y - a.y)) <= reach;
  }
  const path = d.type === 'rect' ? [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }, a] : points;
  return pathDistance(at, path) <= reach;
}

/** Наконечник стрелки в экранных пикселях: [крыло, остриё, крыло]. */
export function arrowHead(from: Pixel, to: Pixel, width: number): Pixel[] {
  const length = 8 + width * 2;
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const wing = (side: number) => ({
    x: to.x - length * Math.cos(angle + side),
    y: to.y - length * Math.sin(angle + side),
  });
  return [wing(Math.PI / 7), to, wing(-Math.PI / 7)];
}
