import type { Board } from '@/types/map';
import { createId } from '@/map/id';

export const EMPTY_BOARD: Board = { markers: [], drawings: [] };

export const isEmptyBoard = (b: Board) => b.markers.length === 0 && b.drawings.length === 0;

/** Добавляет содержимое `extra`, выдавая ему новые id, чтобы они не пересеклись с имеющимися. */
export function mergeBoards(base: Board, extra: Board): Board {
  const renew = <T extends { id: string }>(items: T[]) => items.map((item) => ({ ...item, id: createId() }));
  return {
    markers: [...base.markers, ...renew(extra.markers)],
    drawings: [...base.drawings, ...renew(extra.drawings)],
  };
}
