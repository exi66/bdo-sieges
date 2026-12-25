import type { Board, Drawing, UserMarker } from '@/types/map';
import type { History } from '@/map/history';
import { drawingToObject, markerToObject } from '@/map/objects';

/** Один объект доски: то, что лежит в одной записи `objects`. */
export type Item = { kind: 'marker'; value: UserMarker } | { kind: 'drawing'; value: Drawing };

/** Изменение, пришедшее со стороны. `item: null` — объект удалён, `added` — раньше его не было. */
export interface Patch {
  id: string;
  item: Item | null;
  added: boolean;
}

export const boardItems = ({ markers, drawings }: Board): Item[] => [
  ...markers.map((value): Item => ({ kind: 'marker', value })),
  ...drawings.map((value): Item => ({ kind: 'drawing', value })),
];

export const itemsById = (board: Board) => new Map(boardItems(board).map((item) => [item.value.id, item]));

/** Отпечаток объекта так, как он лежит на сервере: координаты там целые, поэтому сравниваются не сами объекты. */
export const signature = (item: Item) =>
  item.kind === 'marker'
    ? JSON.stringify([markerToObject(item.value), item.value.images ?? []])
    : JSON.stringify(drawingToObject(item.value));

const put = <T extends { id: string }>(list: T[], value: T, add: boolean) => {
  if (list.some((old) => old.id === value.id)) return list.map((old) => (old.id === value.id ? value : old));
  return add ? [...list, value] : list;
};

/** С `add` новый объект дописывается, без него только заменяется имеющийся. */
function patchBoard(board: Board, { id, item }: Patch, add: boolean): Board {
  if (!item) {
    return {
      markers: board.markers.filter((m) => m.id !== id),
      drawings: board.drawings.filter((d) => d.id !== id),
    };
  }
  return item.kind === 'marker'
    ? { ...board, markers: put(board.markers, item.value, add) }
    : { ...board, drawings: put(board.drawings, item.value, add) };
}

export const applyPatches = (board: Board, patches: Patch[]) =>
  patches.reduce((next, patch) => patchBoard(next, patch, true), board);

/**
 * Чужое изменение проходит по всей истории: иначе отмена своей правки откатила бы и его. Новый объект есть во всех
 * шагах, удалённого нет ни в одном, изменённый заменяется там, где он был.
 */
export function patchHistory(history: History<Board>, patches: Patch[]): History<Board> {
  if (!patches.length) return history;
  const older = (board: Board) => patches.reduce((next, patch) => patchBoard(next, patch, patch.added), board);
  return {
    ...history,
    past: history.past.map(older),
    present: applyPatches(history.present, patches),
    future: history.future.map(older),
  };
}

export const signatures = (items: Map<string, Item>) =>
  Object.fromEntries([...items].map(([id, item]) => [id, signature(item)]));

/**
 * Накладывает недошедшие правки (`local`) на то, что сейчас на сервере. `base` — каким сервер был до них: берётся
 * только изменённое здесь, остальное — с сервера.
 */
export function rebase(base: Record<string, string>, local: Board, server: Board): Board {
  const mine = itemsById(local);
  const theirs = itemsById(server);
  const patches: Patch[] = [];
  for (const [id, item] of mine) {
    if (signature(item) !== base[id]) patches.push({ id, item, added: !theirs.has(id) });
  }
  for (const id of Object.keys(base)) {
    if (!mine.has(id)) patches.push({ id, item: null, added: false });
  }
  return applyPatches(server, patches);
}
