/**
 * Карты правит одна вкладка: каждая пишет карту целиком и чистит «ничейные» картинки, поэтому две вкладки
 * затирали бы друг друга. Замок (Web Locks) держится, пока вкладка жива; следующая ждёт его и читает карты заново.
 */
const LOCK = 'bdo-sieges:maps';

export interface TabLock {
  /** Занято ли другой вкладкой прямо сейчас. */
  busy: Promise<boolean>;
  /** Выполнится, когда замок достанется этой вкладке. */
  granted: Promise<void>;
}

let held: TabLock | null = null;

function acquire(): TabLock {
  // Без Web Locks (страница не по https) работаем как есть.
  if (!globalThis.navigator?.locks) return { busy: Promise.resolve(false), granted: Promise.resolve() };

  let setBusy: (busy: boolean) => void;
  const busy = new Promise<boolean>((resolve) => (setBusy = resolve));
  const granted = new Promise<void>((resolve) => {
    const hold = () => {
      resolve();
      // Не завершается: замок отпускается вместе с вкладкой.
      return new Promise<never>(() => {});
    };
    void navigator.locks.request(LOCK, { ifAvailable: true }, (lock) => {
      setBusy(!lock);
      if (lock) return hold();
      void navigator.locks.request(LOCK, hold);
    });
  });
  return { busy, granted };
}

/** Один раз на страницу: StrictMode вызывает эффекты дважды. */
export const lockTab = () => (held ??= acquire());
