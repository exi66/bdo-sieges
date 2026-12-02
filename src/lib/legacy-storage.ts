import { storageKey } from '@/lib/storage';

/** Ключи версии на Next.js: они лежали без префикса проекта. */
const LEGACY_KEYS = [
  'markers',
  'selected-node',
  'show-panorams',
  'show-nodes',
  'show-nodes-regions',
  'show-siege',
  'show-siege-regions',
];

/**
 * Копирует настройки и маркеры из старых ключей в `bdo-sieges:<ключ>`, если новых ещё нет.
 * Старые не удаляются: это запасная копия на случай отката.
 */
export function migrateLegacyStorage(storage?: Pick<Storage, 'getItem' | 'setItem'>) {
  try {
    const target = storage ?? localStorage;
    for (const key of LEGACY_KEYS) {
      const value = target.getItem(key);
      if (value !== null && target.getItem(storageKey(key)) === null) target.setItem(storageKey(key), value);
    }
  } catch {
    /* хранилище недоступно */
  }
}
