import { describe, expect, it } from 'vitest';
import { gameToPixel, pixelToGame } from '@/lib/map/coordinates';

describe('coordinates', () => {
  it('puts the world origin where the tile grid has it', () => {
    expect(gameToPixel({ x: 0, y: 0 })).toEqual([34304, 36096]);
  });

  it('goes east and north: x grows to the right, y grows up (pixel y shrinks)', () => {
    const [px, py] = gameToPixel({ x: 50, y: 50 });
    expect(px).toBeCloseTo(34305);
    expect(py).toBeCloseTo(36095);
  });

  it('round-trips', () => {
    const point = { x: -348106, y: -54155.8 };
    const back = pixelToGame(gameToPixel(point));
    expect(back.x).toBeCloseTo(point.x, 6);
    expect(back.y).toBeCloseTo(point.y, 6);
  });
});
