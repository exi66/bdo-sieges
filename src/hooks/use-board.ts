import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Board, Drawing, UserMarker } from '@/types/map';
import { EMPTY_BOARD, isEmptyBoard, mergeBoards } from '@/map/board';
import { commit, createHistory, redo, undo, type History } from '@/map/history';
import { createId } from '@/map/id';
import { MAX_IMAGES } from '@/map/markers';
import type { Visibility } from '@/app/cloud/maps';
import { rememberedCloudMap, useCloudMap } from '@/hooks/use-cloud-map';
import { lockTab } from '@/app/tab-lock';
import { loadMaps, newMap, rememberCurrentMap, removeMap, saveMap, type SavedMap } from '@/app/map-store';

export type NewMarker = Omit<UserMarker, 'id'>;
export type NewDrawing = Omit<Drawing, 'id'>;

export interface Current {
  id: string;
  title: string;
  created: number;
  history: History<Board>;
  /** У карты из облака: чья она и кому видна. */
  cloud: { owner: string; visibility: Visibility } | null;
}

const open = ({ id, title, created, markers, drawings }: SavedMap): Current => ({
  id,
  title,
  created,
  history: createHistory({ markers, drawings }),
  cloud: null,
});

/** Открытая карта с историей отмены — из браузера или из облака — и список карт браузера. */
export function useBoard() {
  const [maps, setMaps] = useState<SavedMap[]>([]);
  /** `null`, пока карты читаются: правки до этого не принимаются. */
  const [current, setCurrent] = useState<Current | null>(null);
  const [storageFailed, setStorageFailed] = useState(false);
  /** Карты открыты в другой вкладке: ждём, пока её закроют. */
  const [otherTab, setOtherTab] = useState(false);
  const { readOnly, opening, openFailed, syncFailed, openCloud, leaveCloud, setVisibility } = useCloudMap(
    current,
    setCurrent,
  );
  /** Последняя открытая локальная карта: к ней возвращаемся из облачной. */
  const lastLocal = useRef<string | null>(null);
  const board = current?.history.present ?? EMPTY_BOARD;
  /** Что уже лежит в хранилище: открытую, но не тронутую карту не переписываем. */
  const saved = useRef<{ board: Board; title: string } | null>(null);

  const show = useCallback(
    (map: SavedMap) => {
      const next = open(map);
      saved.current = { board: next.history.present, title: next.title };
      setCurrent(next);
      lastLocal.current = map.id;
      rememberCurrentMap(map.id);
      leaveCloud(map.id);
    },
    [leaveCloud],
  );

  useEffect(() => {
    const lock = lockTab();
    void lock.busy.then(setOtherTab);
    void lock.granted.then(() => {
      setOtherTab(false);
      return loadMaps().then(
        async (loaded) => {
          setMaps(loaded.maps);
          lastLocal.current = loaded.current.id;
          const cloudId = rememberedCloudMap();
          // Не открылась (нет сети, вышли, удалили) — показываем локальную.
          if (!cloudId || !(await openCloud(cloudId))) show(loaded.current);
        },
        () => {
          // Хранилище недоступно: работаем в памяти.
          setStorageFailed(true);
          const map = newMap();
          setMaps([map]);
          show(map);
        },
      );
    });
  }, [show, openCloud]);

  useEffect(() => {
    if (!current) return;
    const { id, title, created, history, cloud } = current;
    // Облачную пишет useCloudMap.
    if (cloud) return;
    if (saved.current?.board === history.present && saved.current.title === title) return;
    saved.current = { board: history.present, title };
    const map = { id, title, created, ...history.present };
    setMaps((list) => list.map((m) => (m.id === id ? map : m)));
    saveMap(map).catch(() => setStorageFailed(true));
  }, [current]);

  const setHistory = useCallback(
    (update: (h: History<Board>) => History<Board>) =>
      setCurrent((c) => {
        if (!c || readOnly) return c;
        const history = update(c.history);
        return history === c.history ? c : { ...c, history };
      }),
    [readOnly],
  );
  const change = useCallback(
    (update: (b: Board) => Board, mergeKey?: string) => setHistory((h) => commit(h, update(h.present), mergeKey)),
    [setHistory],
  );

  const actions = useMemo(
    () => ({
      addMarker: (marker: NewMarker) =>
        change((b) => ({ ...b, markers: [...b.markers, { ...marker, id: createId() }] })),
      updateMarker: (id: string, updates: Partial<NewMarker>) => {
        // Набор текста — один шаг отмены, а не по шагу на букву.
        const typed = (['tooltip', 'title', 'body'] as const).find((key) => key in updates);
        change(
          (b) => ({ ...b, markers: b.markers.map((m) => (m.id === id ? { ...m, ...updates } : m)) }),
          typed && `${typed}-${id}`,
        );
      },
      /** Картинки добавляются по готовности, поэтому к текущему списку, а не к тому, что видел вызвавший. */
      addImages: (id: string, images: string[]) =>
        change((b) => ({
          ...b,
          markers: b.markers.map((m) =>
            m.id === id ? { ...m, images: [...(m.images ?? []), ...images].slice(0, MAX_IMAGES) } : m,
          ),
        })),
      addDrawing: (drawing: NewDrawing) =>
        change((b) => ({ ...b, drawings: [...b.drawings, { ...drawing, id: createId() }] })),
      /** Удаляет маркеры и фигуры; всё стёртое одним жестом (`mergeKey`) отменяется разом. */
      remove: (ids: { markers?: string[]; drawings?: string[] }, mergeKey?: string) =>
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
      renameMap: (title: string) => setCurrent((c) => (c && !readOnly ? { ...c, title } : c)),
    }),
    [change, setHistory, readOnly],
  );

  const createMap = (title?: string, content?: Board) => {
    const map = newMap(title, content);
    setMaps((list) => [...list, map]);
    show(map);
    saveMap(map).catch(() => setStorageFailed(true));
  };

  const openMap = (id: string) => {
    const map = maps.find((m) => m.id === id);
    if (map && map.id !== current?.id) show(map);
  };

  const deleteMap = (id: string) => {
    const rest = maps.filter((m) => m.id !== id);
    removeMap(id).catch(() => setStorageFailed(true));
    // Хотя бы одна локальная карта есть всегда: вместо последней заводим пустую.
    if (!rest.length) {
      const map = newMap();
      rest.push(map);
      saveMap(map).catch(() => setStorageFailed(true));
    }
    setMaps(rest);
    if (id === current?.id) show(rest[0]);
  };

  /** Возвращает из облачной карты в локальную. Дописать несохранённое — забота вызывающего. */
  const closeCloud = () => {
    const map = maps.find((m) => m.id === lastLocal.current) ?? maps[0];
    if (current?.cloud && map) show(map);
  };

  return {
    ...board,
    ...actions,
    mapId: current?.id ?? null,
    opening,
    title: current?.title ?? '',
    cloud: current?.cloud ?? null,
    readOnly,
    openCloud,
    closeCloud,
    setVisibility,
    openFailed,
    syncFailed,
    maps,
    createMap,
    openMap,
    deleteMap,
    storageFailed,
    otherTab,
    canUndo: !readOnly && !!current && current.history.past.length > 0,
    canRedo: !readOnly && !!current && current.history.future.length > 0,
  };
}
