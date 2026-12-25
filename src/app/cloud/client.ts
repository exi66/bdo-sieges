import PocketBase, { LocalAuthStore } from 'pocketbase';
import { storageKey } from '@/lib/storage';

const API_URL = import.meta.env.VITE_API_URL || 'https://api.sieges.bdo.exi.moe';

/** Сервер облачных карт (`exi66/bdo-sieges-api`). */
export const pb = new PocketBase(API_URL, new LocalAuthStore(storageKey('auth')));
// Одинаковые запросы подряд не должны отменять друг друга: каждый объект пишется своим.
pb.autoCancellation(false);

export interface User {
  id: string;
  name: string;
  /** Право создавать карты: выдаётся вручную в админке. */
  canCreate: boolean;
}

export function currentUser(): User | null {
  const record = pb.authStore.isValid ? pb.authStore.record : null;
  return record ? { id: record.id, name: String(record.name ?? ''), canCreate: record.canCreate === true } : null;
}

/** Окно Discord; вызывать прямо из щелчка, иначе браузер его не откроет. */
export async function signIn() {
  await pb.collection('users').authWithOAuth2({ provider: 'discord' });
}

export const signOut = () => pb.authStore.clear();

/** Обновляет сессию и `canCreate`; отозванную забывает. */
export async function refreshAuth() {
  if (!pb.authStore.isValid) return;
  try {
    await pb.collection('users').authRefresh();
  } catch (error) {
    const status = (error as { status?: number }).status;
    if (status === 401 || status === 403 || status === 404) pb.authStore.clear();
  }
}
