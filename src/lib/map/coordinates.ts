import type { GamePoint } from '@/types/map';

type Coords = [number, number];

/**
 * Игровые координаты ("kr") — мировые координаты клиента в сантиметрах: x на восток, y на север.
 * Пиксель на PROJECTION_ZOOM = 50 единиц. Начало мира (0, 0) лежит в точке (ORIGIN_X, ORIGIN_Y)
 * сетки тайлов; это не подгонка: сетка собрана из радарных картинок клиента, см. exi66/bdo-map-tiles.
 */
const SCALE = 0.02;
const ORIGIN_X = 34304;
const ORIGIN_Y = 36096;

/** Игровые координаты → пиксели карты на PROJECTION_ZOOM. */
export function gameToPixel({ x, y }: GamePoint): Coords {
  return [ORIGIN_X + SCALE * x, ORIGIN_Y - SCALE * y];
}

/** Пиксели карты на PROJECTION_ZOOM → игровые координаты. */
export function pixelToGame([px, py]: Coords): GamePoint {
  return { x: (px - ORIGIN_X) / SCALE, y: (ORIGIN_Y - py) / SCALE };
}
