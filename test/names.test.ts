import { describe, expect, it } from 'vitest';
import { nodes, panoramas, siegeNodes } from '@/data';
import en from '@/messages/en.json';
import ru from '@/messages/ru.json';

type Names = Record<'node' | 'siege' | 'panorama', Record<string, string>>;
const languages = { ru: ru.names as Names, en: en.names as Names };
const data = { node: nodes, siege: siegeNodes, panorama: panoramas } as const;

describe('names', () => {
  for (const [lang, names] of Object.entries(languages)) {
    for (const [kind, items] of Object.entries(data)) {
      it(`${lang}: every ${kind} has a name`, () => {
        const missing = items.filter((item) => !names[kind as keyof Names][String(item.id)]?.trim()).map((i) => i.id);
        expect(missing).toEqual([]);
      });

      it(`${lang}: no names for ${kind}s that are gone`, () => {
        const ids = new Set(items.map((item) => String(item.id)));
        expect(Object.keys(names[kind as keyof Names]).filter((id) => !ids.has(id))).toEqual([]);
      });
    }
  }
});
