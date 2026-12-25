/** Типы картинок в файле карты и их расширения. */
export const IMAGE_TYPES: Record<string, string> = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg' };

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const MAX_SIDE = 2560;

export function createImageId(): string {
  const alphabet = '0123456789abcdefghijklmnopqrstuvwxyz';
  return Array.from(crypto.getRandomValues(new Uint8Array(15)), (byte) => alphabet[byte % alphabet.length]).join('');
}

/** Тип по первым байтам: расширению из чужого файла не верим. */
export function imageType(bytes: Uint8Array): string | null {
  const starts = (at: number, signature: number[]) => signature.every((byte, i) => bytes[at + i] === byte);
  if (starts(0, [0x89, 0x50, 0x4e, 0x47])) return 'image/png';
  if (starts(0, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (starts(0, [0x52, 0x49, 0x46, 0x46]) && starts(8, [0x57, 0x45, 0x42, 0x50])) return 'image/webp';
  return null;
}

/** Скриншот → WebP не больше 2 МБ (JPEG там, где браузер не умеет кодировать WebP). */
export async function compressImage(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    let scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    for (; scale > 0.05; scale *= 0.75) {
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.9, 0.75, 0.6]) {
        let blob = await encode(canvas, 'image/webp', quality);
        if (blob.type !== 'image/webp') blob = await encode(canvas, 'image/jpeg', quality);
        if (blob.size <= MAX_IMAGE_BYTES) return blob;
      }
    }
    throw new Error('image is too large');
  } finally {
    bitmap.close();
  }
}

const encode = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('cannot encode image'))), type, quality),
  );
