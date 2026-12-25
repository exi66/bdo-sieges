import { pb } from '@/app/cloud/client';
import { loadImage as loadStored, saveImage } from '@/app/image-store';

/**
 * Какие картинки лежат на сервере: id картинки → запись, из которой её скачать, и имя файла в каждой записи.
 * Файл называется `<id картинки>_<случайное>.<расширение>`.
 */
const sources = new Map<string, string>();
const names = new Map<string, string>();

export const imageIdOf = (filename: string) => filename.split(/[_.]/)[0];

export function rememberImages(recordId: string, filenames: string[]) {
  for (const name of filenames) {
    sources.set(imageIdOf(name), recordId);
    names.set(`${recordId}/${imageIdOf(name)}`, name);
  }
}

export const serverName = (recordId: string, imageId: string) => names.get(`${recordId}/${imageId}`);

/** Размер миниатюры из схемы сервера (`objects.images.thumbs`). */
const THUMBNAIL = '240x0';

async function download(id: string, thumb?: string): Promise<Blob | undefined> {
  const recordId = sources.get(id);
  const filename = recordId && serverName(recordId, id);
  if (!recordId || !filename) return;
  // Закрытой карте нужен токен; по ссылке файлы отдаются и без него.
  const token = pb.authStore.isValid ? await pb.files.getToken() : undefined;
  const url = pb.files.getURL({ id: recordId, collectionName: 'objects' }, filename, {
    ...(token && { token }),
    ...(thumb && { thumb }),
  });
  const response = await fetch(url);
  return response.ok ? response.blob() : undefined;
}

/** Картинку не прочитать ни из браузера, ни с сервера. */
export class MissingImageError extends Error {}

/** То же, что `loadImage`, но без картинки продолжать нельзя. */
export async function requireImage(id: string): Promise<Blob> {
  const blob = await loadImage(id);
  if (!blob) throw new MissingImageError(id);
  return blob;
}

/** Миниатюра для карточки: своя картинка целиком, а чужую с сервера берём уменьшенной и не сохраняем. */
export async function loadThumbnail(id: string): Promise<Blob | undefined> {
  const stored = await loadStored(id).catch(() => undefined);
  return stored ?? download(id, THUMBNAIL).catch(() => undefined);
}

/** Картинка из браузера, а если её там нет — с сервера; скачанная остаётся в браузере. */
export async function loadImage(id: string): Promise<Blob | undefined> {
  const stored = await loadStored(id).catch(() => undefined);
  if (stored) return stored;
  const blob = await download(id).catch(() => undefined);
  if (blob) await saveImage(id, blob).catch(() => {});
  return blob;
}
