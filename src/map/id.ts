import { z } from 'zod';

/** 15 символов a-z0-9 — формат id записи PocketBase: маркеры, фигуры и картинки. */
export function createId(): string {
  const alphabet = '0123456789abcdefghijklmnopqrstuvwxyz';
  return Array.from(crypto.getRandomValues(new Uint8Array(15)), (byte) => alphabet[byte % alphabet.length]).join('');
}

/** Числовые id прежних версий заменяются новыми: снаружи на них никто не ссылается. */
export const idSchema = z.union([z.string().regex(/^[a-z0-9]{15}$/), z.number().transform(() => createId())]);
