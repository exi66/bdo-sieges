/** Точка в игровых координатах (формат "kr"). */
export interface GamePoint {
  x: number;
  y: number;
}

export interface GameLocation extends GamePoint {
  fmt: string;
}

/** Узел или территория осады на карте. */
export interface MapNode {
  id: number;
  name: string;
  location: GameLocation;
  polygon: GamePoint[];
  /** Узел использует обновлённое смещение координат. */
  new?: boolean;
}

export interface PanoramaNode {
  id: number;
  name: string;
  location: GameLocation;
  image: string;
}

export type MarkerType = 0 | 1 | 2;

/** Пользовательский маркер, сохраняемый в localStorage и в коде экспорта. */
export interface UserMarker {
  id: number;
  type: MarkerType;
  position: { lat: number; lng: number };
  color: number | null;
  icon: string | null;
  tooltip: string;
  draggable?: boolean;
}

export type DrawingType = 'pen' | 'highlight' | 'line' | 'arrow' | 'rect' | 'circle' | 'text';

/** Точка карты: [lat, lng]. */
export type MapPoint = [number, number];

/** Нарисованная фигура. У rect и circle две точки (углы; центр и край), у text — одна. */
export interface Drawing {
  id: number;
  type: DrawingType;
  /** Игровой цвет 1–40, как у маркеров (класс color-N). */
  color: number;
  /** Индекс толщины (кегля у текста). */
  size: number;
  points: MapPoint[];
  text?: string;
}

/** Всё, что пользователь нанёс на карту: сохраняется, отменяется и передаётся кодом целиком. */
export interface Board {
  markers: UserMarker[];
  drawings: Drawing[];
}
