import type { LatLngBoundsLiteral, LatLngTuple } from 'leaflet';

/** Зум, в пикселях которого заданы все проекции координат (не предел зума карты). */
export const PROJECTION_ZOOM = 8;
/** Родное разрешение радара клиента: глубже деталей нет, тайлы растягиваются. */
export const TILE_NATIVE_ZOOM = 7;
/** Предел зума карты. */
export const MAX_ZOOM = 9;
export const MIN_ZOOM = 4;
/** С какого зума видна сетка построек: дальше клетки по 2 м сливаются. */
export const BUILD_GRID_MIN_ZOOM = 9;
export const DEFAULT_ZOOM = 4;
export const DEFAULT_CENTER: LatLngTuple = [-140, 140];
export const MAX_BOUNDS: LatLngBoundsLiteral = [
  [-240, 0],
  [0, 250],
];

/** Границы мира в единицах CRS.Simple — для тайлов и маски регионов. */
const WORLD_HALF_HEIGHT = 30718;
const WORLD_HALF_WIDTH = 28768;

export const TILE_BOUNDS: LatLngBoundsLiteral = [
  [WORLD_HALF_HEIGHT, -WORLD_HALF_WIDTH],
  [-WORLD_HALF_HEIGHT, WORLD_HALF_WIDTH],
];

export const WORLD_RING: LatLngTuple[] = [
  [-WORLD_HALF_HEIGHT, -WORLD_HALF_WIDTH],
  [WORLD_HALF_HEIGHT, -WORLD_HALF_WIDTH],
  [WORLD_HALF_HEIGHT, WORLD_HALF_WIDTH],
  [-WORLD_HALF_HEIGHT, WORLD_HALF_WIDTH],
];

/** Тайлы собраны из клиента игры (см. README); адрес своего сервера можно переопределить через VITE_TILE_URL. */
export const TILE_URL: string = import.meta.env.VITE_TILE_URL || 'https://tiles.sieges.bdo.exi.moe/{z}/{x}_{y}.webp';
/** Те же тайлы на GitHub Pages: запасной источник, включается в меню слоёв. */
export const GITHUB_TILE_URL = 'https://exi66.github.io/bdo-map-tiles/{z}/{x}_{y}.webp';

export const COLOR_COUNT = 40;
