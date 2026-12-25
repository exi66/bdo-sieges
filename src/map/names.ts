import type { ParseKeys, TFunction } from 'i18next';

/** Что называется: ноды, территории осады и панорамы (ключи `names.<kind>.<id>` в src/messages). */
export type NameKind = 'node' | 'siege' | 'panorama';

/**
 * Название ноды, территории или панорамы на текущем языке. Названия нод и панорам взяты из локализации игры
 * (LOC, тип 29, ключ — id ноды), поэтому у каждого узла из src/data должен быть ключ в каждом языке
 * (это проверяет test/names.test.ts).
 */
export function nodeName(t: TFunction, kind: NameKind, id: number): string {
  return String(t(`names.${kind}.${id}` as ParseKeys));
}
