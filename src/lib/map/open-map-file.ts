import { saveImage } from '@/lib/map/image-store';
import { MAP_FILE_EXTENSION, unpackMap, type OpenedMap } from '@/lib/map/map-file';

export const isMapFile = (file: File) => file.name.toLowerCase().endsWith(MAP_FILE_EXTENSION);

/** Читает файл карты и кладёт его картинки в хранилище; `null`, если прочитать не вышло. */
export async function openMapFile(file: File): Promise<Omit<OpenedMap, 'images'> | null> {
  try {
    const opened = unpackMap(new Uint8Array(await file.arrayBuffer()));
    if (!opened) return null;
    // Картинки отвергнутой карты уберёт чистка сирот при следующей загрузке.
    for (const { id, blob } of opened.images) await saveImage(id, blob);
    return { title: opened.title, board: opened.board };
  } catch {
    return null;
  }
}
