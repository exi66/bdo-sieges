import type { Board } from '@/types/map';
import { run } from '@/app/db';

/** Правки своей облачной карты, ещё не дошедшие до сервера: переживают закрытие вкладки. */
export interface Unsent {
  mapId: string;
  title: string;
  board: Board;
  /** Что было на сервере: название и отпечатки объектов (`signature`). */
  baseTitle: string;
  base: Record<string, string>;
}

export async function saveUnsent(unsent: Unsent): Promise<void> {
  await run('outbox', 'readwrite', (store) => store.put(unsent));
}

export async function dropUnsent(mapId: string): Promise<void> {
  await run('outbox', 'readwrite', (store) => store.delete(mapId));
}

export const readUnsent = (mapId: string) => run<Unsent | undefined>('outbox', 'readonly', (s) => s.get(mapId));

export const readAllUnsent = () => run<Unsent[]>('outbox', 'readonly', (store) => store.getAll());
