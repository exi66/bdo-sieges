import { run } from '@/lib/map/db';

/** Скриншоты маркеров лежат отдельно от карт: карта переписывается при каждой правке, картинки — нет. */
interface Stored {
  blob: Blob;
  added: number;
}

export async function saveImage(id: string, blob: Blob): Promise<void> {
  await run('images', 'readwrite', (store) => store.put({ blob, added: Date.now() } satisfies Stored, id));
}

export async function loadImage(id: string): Promise<Blob | undefined> {
  return (await run<Stored | undefined>('images', 'readonly', (store) => store.get(id)))?.blob;
}

/**
 * Удаляет картинки, на которые не ссылается ни один маркер. Вызывается при загрузке страницы, пока отменять
 * нечего; добавленные после `before` не трогает.
 */
export async function pruneImages(used: Set<string>, before: number): Promise<void> {
  for (const key of await run('images', 'readonly', (store) => store.getAllKeys())) {
    if (used.has(String(key))) continue;
    const stored = await run<Stored | undefined>('images', 'readonly', (store) => store.get(key));
    if (stored && stored.added < before) await run('images', 'readwrite', (store) => store.delete(key));
  }
}
