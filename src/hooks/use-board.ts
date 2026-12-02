import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Board, Drawing, UserMarker } from '@/types/map';
import { EMPTY_BOARD, isEmptyBoard, mergeBoards } from '@/lib/map/board';
import { storedDrawingsSchema } from '@/lib/map/drawings';
import { commit, createHistory, redo, undo } from '@/lib/map/history';
import { createId, storedMarkersSchema } from '@/lib/map/markers';
import { readStored, writeStored } from '@/lib/storage';

export type NewMarker = Omit<UserMarker, 'id'>;
export type NewDrawing = Omit<Drawing, 'id'>;

const load = (): Board => ({
  markers: readStored('markers', storedMarkersSchema) ?? [],
  drawings: readStored('drawings', storedDrawingsSchema) ?? [],
});

/** Маркеры и рисунки пользователя: сохранение в localStorage и общая история отмены. */
export function useBoard() {
  const [history, setHistory] = useState(() => createHistory(load()));
  const board = history.present;
  const untouched = useRef<Board | null>(board);

  useEffect(() => {
    // Пока ничего не менялось, хранилище не переписываем.
    if (board === untouched.current) return;
    untouched.current = null;
    writeStored('markers', board.markers);
    writeStored('drawings', board.drawings);
  }, [board]);

  const change = useCallback(
    (update: (b: Board) => Board, mergeKey?: string) => setHistory((h) => commit(h, update(h.present), mergeKey)),
    [],
  );

  const actions = useMemo(
    () => ({
      addMarker: (marker: NewMarker) =>
        change((b) => ({ ...b, markers: [...b.markers, { ...marker, id: createId(b.markers) }] })),
      updateMarker: (id: number, updates: Partial<NewMarker>) =>
        change(
          (b) => ({ ...b, markers: b.markers.map((m) => (m.id === id ? { ...m, ...updates } : m)) }),
          // Набор подписи — один шаг отмены, а не по шагу на букву.
          'tooltip' in updates ? `tooltip-${id}` : undefined,
        ),
      addDrawing: (drawing: NewDrawing) =>
        change((b) => ({ ...b, drawings: [...b.drawings, { ...drawing, id: createId(b.drawings) }] })),
      /** Удаляет маркеры и фигуры; всё стёртое одним жестом (`mergeKey`) отменяется разом. */
      remove: (ids: { markers?: number[]; drawings?: number[] }, mergeKey?: string) =>
        change((b) => {
          const markers = b.markers.filter((m) => !ids.markers?.includes(m.id));
          const drawings = b.drawings.filter((d) => !ids.drawings?.includes(d.id));
          const same = markers.length === b.markers.length && drawings.length === b.drawings.length;
          return same ? b : { markers, drawings };
        }, mergeKey),
      replace: (next: Board) => change(() => next),
      append: (extra: Board) => change((b) => mergeBoards(b, extra)),
      clear: () => change((b) => (isEmptyBoard(b) ? b : EMPTY_BOARD)),
      undo: () => setHistory(undo),
      redo: () => setHistory(redo),
    }),
    [change],
  );

  return { ...board, ...actions, canUndo: history.past.length > 0, canRedo: history.future.length > 0 };
}
