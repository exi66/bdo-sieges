import type { Board } from '@/types/map';

/** Код в том виде, в каком его выдавали прежние версии сайта. */
export async function encodeShareCode({ markers, drawings }: Board): Promise<string> {
  const [prefix, data] = drawings.length ? ['v3.', { markers, drawings }] : ['v2.', markers];
  const stream = new Blob([JSON.stringify(data)]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  const base64 = btoa(String.fromCharCode(...bytes));
  return prefix + base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
