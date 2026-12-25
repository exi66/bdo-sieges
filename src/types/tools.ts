import type { MapPoint, MarkerType } from '@/types/map';

export type DrawTool = 'pan' | 'pen' | 'highlight' | 'line' | 'arrow' | 'rect' | 'circle' | 'text' | 'marker' | 'erase';

/** Настройки маркера, который ставит инструмент «Маркер». */
export interface Stamp {
  type: MarkerType;
  color: number;
  icon: string;
  tooltip: string;
}

/** Подпись, которую сейчас набирают: где на карте и где на экране. */
export interface TextDraft {
  at: MapPoint;
  screen: { x: number; y: number };
}
