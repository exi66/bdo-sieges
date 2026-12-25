import { z } from 'zod';
import type { MarkerType, UserMarker } from '@/types/map';
import { COLOR_COUNT } from '@/lib/map/constants';

export const MARKER_TYPES = [
  { type: 0, langKey: 'tool_fortress' },
  { type: 1, langKey: 'tool_flag' },
  { type: 2, langKey: 'tool_marker' },
] as const satisfies readonly { type: MarkerType; langKey: string }[];

export const MARKER_ICONS = [
  'icon-empty',
  'icon-crown',
  'icon-shield',
  'icon-sword',
  'icon-cannon',
  'icon-first',
  'icon-second',
  'icon-third',
  'icon-fourth',
  'icon-fifth',
] as const;

export const MARKER_COLORS = Array.from({ length: COLOR_COUNT }, (_, i) => i + 1);

export const MAX_TITLE_LENGTH = 200;
export const MAX_BODY_LENGTH = 20000;
export const MAX_IMAGES = 5;

export const hasCard = (m: Pick<UserMarker, 'title' | 'body' | 'images'>) => !!(m.title || m.body || m.images?.length);

export const DEFAULT_ICON = MARKER_ICONS[0];
export const DEFAULT_COLOR = 1;

export const isMarkerType = (value: unknown): value is MarkerType => MARKER_TYPES.some((t) => t.type === value);

export const isMarkerIcon = (value: unknown): value is string => (MARKER_ICONS as readonly unknown[]).includes(value);

/** Маркер из недоверенного источника (localStorage, код импорта): проверка и нормализация. */
const markerSchema: z.ZodType<UserMarker> = z.object({
  id: z.number(),
  type: z.literal([0, 1, 2]),
  position: z.object({ lat: z.number(), lng: z.number() }),
  color: z
    .number()
    .int()
    .min(1)
    .max(COLOR_COUNT)
    .nullish()
    .transform((v) => v ?? null),
  icon: z
    .enum(MARKER_ICONS)
    .nullish()
    .transform((v) => v ?? null),
  tooltip: z
    .string()
    .nullish()
    .transform((v) => v ?? ''),
  draggable: z
    .unknown()
    .optional()
    .transform((v) => v === true),
  title: z.string().max(MAX_TITLE_LENGTH).optional(),
  body: z.string().max(MAX_BODY_LENGTH).optional(),
  images: z.array(z.string()).max(MAX_IMAGES).optional(),
});

/** Массив маркеров целиком: любая ошибка отклоняет весь список (импорт). */
export const markersSchema = z.array(markerSchema);

/** Сохранённые маркеры: битые записи из старых версий отбрасываются по одной. */
export const storedMarkersSchema = z.array(z.unknown()).transform((items) =>
  items.flatMap((item) => {
    const result = markerSchema.safeParse(item);
    return result.success ? [result.data] : [];
  }),
);

/** Уникальный id, даже если маркеры добавляются быстрее, чем раз в мс. */
export function createId(existing: { id: number }[]): number {
  const maxId = existing.reduce((max, m) => Math.max(max, m.id), 0);
  return Math.max(Date.now(), maxId + 1);
}

export function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
