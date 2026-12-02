import { z } from 'zod';
import type { Board } from '@/types/map';
import { drawingsSchema } from '@/lib/map/drawings';
import { markersSchema } from '@/lib/map/markers';

/**
 * Код обмена картой.
 * v3: "v3." + base64url(deflate-raw(JSON)) — маркеры и рисунки.
 * v2: то же с массивом маркеров; так кодируется карта без рисунков, чтобы код понимали старые копии страницы.
 * v1 (устаревший): base64(encodeURIComponent(JSON)) — поддерживается при импорте.
 */
const V2_PREFIX = 'v2.';
const V3_PREFIX = 'v3.';

const boardSchema = z.object({ markers: markersSchema, drawings: drawingsSchema });

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const normalized = base64.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(normalized), (char) => char.charCodeAt(0));
}

async function pipe(bytes: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream) {
  const response = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await response.arrayBuffer());
}

export async function encodeShareCode({ markers, drawings }: Board): Promise<string> {
  const [prefix, data] = drawings.length ? [V3_PREFIX, { markers, drawings }] : [V2_PREFIX, markers];
  const json = new TextEncoder().encode(JSON.stringify(data));
  const compressed = await pipe(json, new CompressionStream('deflate-raw'));
  return prefix + bytesToBase64Url(compressed);
}

async function inflate(base64: string): Promise<unknown> {
  const raw = await pipe(base64UrlToBytes(base64), new DecompressionStream('deflate-raw'));
  return JSON.parse(new TextDecoder().decode(raw));
}

const fromMarkers = (data: unknown): Board | null => {
  const markers = markersSchema.safeParse(data).data;
  return markers ? { markers, drawings: [] } : null;
};

/** Возвращает содержимое карты или null, если код повреждён или данные некорректны. */
export async function decodeShareCode(code: string): Promise<Board | null> {
  try {
    const trimmed = code.trim();
    if (trimmed.startsWith(V3_PREFIX)) {
      return boardSchema.safeParse(await inflate(trimmed.slice(V3_PREFIX.length))).data ?? null;
    }
    if (trimmed.startsWith(V2_PREFIX)) return fromMarkers(await inflate(trimmed.slice(V2_PREFIX.length)));
    return fromMarkers(JSON.parse(decodeURIComponent(atob(trimmed))));
  } catch {
    return null;
  }
}
