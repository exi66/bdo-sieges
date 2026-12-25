import type { Board } from '@/types/map';
import { MAP_FILE_EXTENSION, packMap } from '@/map/map-file';

/** Отдаёт карту браузеру файлом `.bdomap`. */
export async function saveMapFile(title: string, board: Board, loadImage: (id: string) => Promise<Blob | undefined>) {
  const bytes = await packMap(board, title, loadImage);
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([bytes], { type: 'application/zip' }));
  link.download = (title.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'map') + MAP_FILE_EXTENSION;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
