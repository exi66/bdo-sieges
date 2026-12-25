import { useEffect, useRef, useState } from 'react';
import type { Board } from '@/types/map';
import type { useBoard } from '@/hooks/use-board';
import { openMapFile } from '@/app/open-map-file';
import { isEmptyBoard } from '@/map/board';

/** Карта из файла или старого кода. У кода названия нет: текущее остаётся. */
export interface Incoming {
  title?: string;
  board: Board;
}

/**
 * Единственный путь, которым чужая карта попадает к пользователю. Пустую текущую заменяет сразу, про непустую
 * спрашивает: `pending` ждёт выбора. Если открытую нельзя менять, открывается новой картой.
 */
export function useMapImport(board: ReturnType<typeof useBoard>, onStart: () => void) {
  const [reading, setReading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState<Incoming | null>(null);
  // За время чтения файла карту могли изменить: решаем по свежей.
  const latest = useRef(board);
  useEffect(() => {
    latest.current = board;
  });

  useEffect(() => {
    if (!failed) return;
    const timer = setTimeout(() => setFailed(false), 4000);
    return () => clearTimeout(timer);
  }, [failed]);

  const replace = (incoming: Incoming) => {
    latest.current.replace(incoming.board);
    if (incoming.title !== undefined) latest.current.renameMap(incoming.title);
    setPending(null);
  };

  const receive = (incoming: Incoming) => {
    onStart();
    setFailed(false);
    if (latest.current.readOnly) latest.current.createMap(incoming.title, incoming.board);
    else if (isEmptyBoard(latest.current)) replace(incoming);
    else setPending(incoming);
  };

  return {
    reading,
    failed,
    pending,
    receive,
    fail: () => setFailed(true),
    openFile: async (file: File) => {
      // Пока карты читаются или идёт прошлый файл, новый не берём.
      if (!latest.current.mapId || reading) return;
      onStart();
      setFailed(false);
      setPending(null);
      setReading(true);
      const opened = await openMapFile(file);
      setReading(false);
      if (opened) receive(opened);
      else setFailed(true);
    },
    replace: () => pending && replace(pending),
    append: () => {
      if (pending) latest.current.append(pending.board);
      setPending(null);
    },
    asNew: () => {
      if (pending) latest.current.createMap(pending.title, pending.board);
      setPending(null);
    },
    cancel: () => setPending(null),
  };
}
