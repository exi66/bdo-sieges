import { strToU8, unzipSync, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import type { Board } from '@/types/map';
import { gameToLatLng, latLngToGame } from '@/map/coordinates';
import { packMap, unpackMap } from '@/map/map-file';

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);

const board: Board = {
  markers: [
    {
      id: 'm00000000000007',
      type: 0,
      position: gameToLatLng({ x: -12345, y: 67890 }),
      color: 3,
      icon: 'icon-shield',
      tooltip: 'Ворота',
      draggable: true,
      title: 'Оборона',
      body: '**Кто стоит**',
      images: ['abc', 'lost'],
    },
  ],
  drawings: [
    {
      id: 'd00000000000007',
      type: 'arrow',
      color: 18,
      size: 1,
      points: [
        [-100, 100],
        [-101, 102],
      ],
    },
  ],
};

const load = async (id: string) => (id === 'abc' ? new Blob([png], { type: 'image/png' }) : undefined);

const readJson = (bytes: Uint8Array) => JSON.parse(new TextDecoder().decode(unzipSync(bytes)['map.json']));

describe('map file', () => {
  it('stores game coordinates and images as separate files', async () => {
    const bytes = await packMap(board, 'Велия', load);
    const json = readJson(bytes);
    expect(json.title).toBe('Велия');
    expect(json.objects[0].data).toMatchObject({ x: -12345, y: 67890, label: 'Ворота' });
    expect(json.objects[0].images).toEqual(['images/abc.png']);
    expect(json.objects.map((o: { id: string }) => o.id)).toEqual(['m00000000000007', 'd00000000000007']);
    expect(unzipSync(bytes)['images/abc.png']).toEqual(png);
  });

  it('opens what it saved, giving images new ids', async () => {
    const opened = unpackMap(await packMap(board, 'Велия', load))!;
    expect(opened.title).toBe('Велия');
    const [marker] = opened.board.markers;
    expect(marker).toMatchObject({ tooltip: 'Ворота', title: 'Оборона', body: '**Кто стоит**', draggable: true });
    expect(latLngToGame(marker.position).x).toBeCloseTo(-12345, 6);
    expect(latLngToGame(marker.position).y).toBeCloseTo(67890, 6);
    expect(marker.images).toEqual([opened.images[0].id]);
    expect(marker.images).not.toEqual(['abc']);
    expect(opened.images[0].blob.type).toBe('image/png');
    const [drawing] = opened.board.drawings;
    expect(drawing.points[1][0]).toBeCloseTo(-101, 2);
    expect(drawing.points[1][1]).toBeCloseTo(102, 2);
  });

  it('rejects broken files and invalid objects, and skips fake images', async () => {
    expect(unpackMap(new Uint8Array([1, 2, 3]))).toBeNull();
    const json = readJson(await packMap(board, '', load));

    const fake = unpackMap(zipSync({ 'map.json': strToU8(JSON.stringify(json)), 'images/abc.png': strToU8('<svg>') }))!;
    expect(fake.images).toEqual([]);
    expect(fake.board.markers[0].images).toEqual([]);

    json.objects[0].data.color = 999;
    expect(unpackMap(zipSync({ 'map.json': strToU8(JSON.stringify(json)) }))).toBeNull();
  });
});
