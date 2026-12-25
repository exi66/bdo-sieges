import { describe, expect, it } from 'vitest';
import { mergeBoards } from '@/map/board';
import { hitDrawing } from '@/map/drawings';
import { commit, createHistory, redo, undo } from '@/map/history';
import type { Drawing, MapPoint } from '@/types/map';

const project = ([x, y]: MapPoint) => ({ x, y });
const shape = (type: Drawing['type'], points: MapPoint[], text?: string): Drawing => ({
  id: 'd00000000000001',
  type,
  color: 1,
  size: 0,
  points,
  text,
});
const hit = (d: Drawing, x: number, y: number) => hitDrawing(d, { x, y }, project);

describe('eraser hit test', () => {
  it('hits lines near any segment', () => {
    const line = shape('pen', [
      [0, 0],
      [100, 0],
      [100, 100],
    ]);
    expect(hit(line, 50, 5)).toBe(true);
    expect(hit(line, 105, 50)).toBe(true);
    expect(hit(line, 50, 50)).toBe(false);
  });

  it('hits the outline of rectangles and circles, not their inside', () => {
    const rect = shape('rect', [
      [0, 0],
      [100, 100],
    ]);
    expect(hit(rect, 0, 50)).toBe(true);
    expect(hit(rect, 50, 50)).toBe(false);
    const circle = shape('circle', [
      [0, 0],
      [50, 0],
    ]);
    expect(hit(circle, 0, 52)).toBe(true);
    expect(hit(circle, 0, 0)).toBe(false);
  });

  it('hits text by its box', () => {
    const text = shape('text', [[0, 0]], 'abcdef');
    expect(hit(text, 20, 0)).toBe(true);
    expect(hit(text, 80, 0)).toBe(false);
  });
});

describe('history', () => {
  it('undoes and redoes, merging steps with the same key', () => {
    let h = createHistory('');
    h = commit(h, 'a', 'typing');
    h = commit(h, 'ab', 'typing');
    h = commit(h, 'ab!');
    expect(undo(h).present).toBe('ab');
    expect(undo(undo(h)).present).toBe('');
    expect(redo(undo(h)).present).toBe('ab!');
    expect(commit(undo(h), 'x').future).toEqual([]);
  });
});

describe('boards', () => {
  it('gives appended items new ids', () => {
    const board = { markers: [], drawings: [shape('line', [[0, 0]])] };
    const ids = mergeBoards(board, board).drawings.map((d) => d.id);
    expect(new Set(ids).size).toBe(2);
  });
});
