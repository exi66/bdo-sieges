import type { Board } from '@/types/map';
import { createId } from '@/lib/map/markers';

export const EMPTY_BOARD: Board = { markers: [], drawings: [] };

export const isEmptyBoard = (b: Board) => b.markers.length === 0 && b.drawings.length === 0;

/** Добавляет содержимое `extra`, выдавая ему новые id, чтобы они не пересеклись с имеющимися. */
export function mergeBoards(base: Board, extra: Board): Board {
  const append = <T extends { id: number }>(list: T[], items: T[]) =>
    items.reduce((result, item) => [...result, { ...item, id: createId(result) }], list);
  return { markers: append(base.markers, extra.markers), drawings: append(base.drawings, extra.drawings) };
}
