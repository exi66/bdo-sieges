/** История изменений для отмены и повтора. Живёт только в памяти. */
export interface History<T> {
  past: T[];
  present: T;
  future: T[];
  /** Подряд идущие изменения с одним ключом отменяются одним шагом. */
  mergeKey?: string;
}

const LIMIT = 100;

export const createHistory = <T>(present: T): History<T> => ({ past: [], present, future: [] });

export function commit<T>(h: History<T>, next: T, mergeKey?: string): History<T> {
  if (next === h.present) return h;
  const merge = mergeKey !== undefined && mergeKey === h.mergeKey;
  return {
    past: merge ? h.past : [...h.past, h.present].slice(-LIMIT),
    present: next,
    future: [],
    mergeKey,
  };
}

export function undo<T>(h: History<T>): History<T> {
  const previous = h.past.at(-1);
  if (previous === undefined) return h;
  return { past: h.past.slice(0, -1), present: previous, future: [h.present, ...h.future] };
}

export function redo<T>(h: History<T>): History<T> {
  const [next, ...future] = h.future;
  if (next === undefined) return h;
  return { past: [...h.past, h.present], present: next, future };
}
