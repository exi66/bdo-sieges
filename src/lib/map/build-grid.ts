import type { GamePoint } from '@/types/map';
import { PROJECTION_ZOOM } from '@/lib/map/constants';
import { gameToPixel, pixelToGame } from '@/lib/map/coordinates';

/** Сторона клетки сетки построек в игровых единицах (2 м) — измерено по скриншоту сетки и координатам NPC. */
export const BUILD_CELL = 200;

/**
 * Где проходят линии сетки относительно начала мира. По скриншоту из Велии сдвига нет с точностью около
 * полуметра. Если в другом месте линии расходятся с игрой, поправить здесь (в см, меньше BUILD_CELL).
 */
export const BUILD_GRID_OFFSET: GamePoint = { x: 0, y: 0 };

/** Координаты линий сетки (по x — вертикальных, по y — горизонтальных) внутри тайла, в его пикселях. */
export function buildGridLines(tile: { x: number; y: number; z: number }, size: number) {
  const scale = 2 ** (tile.z - PROJECTION_ZOOM);
  const origin = gameToPixel(BUILD_GRID_OFFSET);
  const step = (gameToPixel({ x: BUILD_CELL, y: 0 })[0] - gameToPixel({ x: 0, y: 0 })[0]) * scale;
  const along = (start: number) => {
    const first = (((start % step) + step) % step) + 0;
    return Array.from({ length: Math.floor((size - first) / step) + 1 }, (_, i) => first + i * step);
  };
  return { x: along(origin[0] * scale - tile.x * size), y: along(origin[1] * scale - tile.y * size) };
}

/** Точка карты (lat/lng), перенесённая в ближайший узел сетки — туда, где в игре стоит колышек. */
export function snapToBuildGrid({ lat, lng }: { lat: number; lng: number }) {
  // L.CRS.Simple: пиксель на зуме z — это (lng, -lat) · 2^z.
  const scale = 2 ** PROJECTION_ZOOM;
  const game = pixelToGame([lng * scale, -lat * scale]);
  const nearest = (value: number, offset: number) => Math.round((value - offset) / BUILD_CELL) * BUILD_CELL + offset;
  const [px, py] = gameToPixel({ x: nearest(game.x, BUILD_GRID_OFFSET.x), y: nearest(game.y, BUILD_GRID_OFFSET.y) });
  return { lat: -py / scale, lng: px / scale };
}
