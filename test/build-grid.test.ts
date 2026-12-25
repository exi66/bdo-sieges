import { describe, expect, it } from 'vitest';
import { BUILD_CELL, buildGridLines, snapToBuildGrid } from '@/lib/map/build-grid';
import { PROJECTION_ZOOM } from '@/lib/map/constants';
import { pixelToGame } from '@/lib/map/coordinates';

describe('build grid', () => {
  it('puts lines on multiples of the cell in world coordinates', () => {
    const tile = { x: 260, y: 270, z: 9 };
    const lines = buildGridLines(tile, 256);
    const scale = 2 ** (tile.z - PROJECTION_ZOOM);

    for (const x of lines.x) {
      const world = pixelToGame([(tile.x * 256 + x) / scale, 0]).x;
      expect(world / BUILD_CELL).toBeCloseTo(Math.round(world / BUILD_CELL), 6);
    }
    for (const y of lines.y) {
      const world = pixelToGame([0, (tile.y * 256 + y) / scale]).y;
      expect(world / BUILD_CELL).toBeCloseTo(Math.round(world / BUILD_CELL), 6);
    }
  });

  it('spaces lines 4 px apart per cell at the projection zoom and twice that one zoom deeper', () => {
    const at = (z: number) => buildGridLines({ x: 100, y: 100, z }, 256).x;
    expect(at(8)[1] - at(8)[0]).toBeCloseTo(4);
    expect(at(9)[1] - at(9)[0]).toBeCloseTo(8);
  });

  it('snaps a map point to the nearest grid node', () => {
    const snapped = snapToBuildGrid({ lat: -141.2345, lng: 139.8765 });
    const world = pixelToGame([snapped.lng * 256, -snapped.lat * 256]);

    expect(world.x / BUILD_CELL).toBeCloseTo(Math.round(world.x / BUILD_CELL), 6);
    expect(world.y / BUILD_CELL).toBeCloseTo(Math.round(world.y / BUILD_CELL), 6);
    // Не дальше половины клетки: клетка на зуме 8 — 4 px.
    expect(Math.abs(snapped.lng - 139.8765) * 256).toBeLessThanOrEqual(2);
    expect(Math.abs(snapped.lat + 141.2345) * 256).toBeLessThanOrEqual(2);
  });
});
