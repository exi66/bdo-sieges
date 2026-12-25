import { useState } from 'react';
import { DEFAULT_DRAW_COLOR, DEFAULT_SIZE, STROKE_WIDTHS } from '@/map/drawings';
import { DEFAULT_COLOR, DEFAULT_ICON } from '@/map/markers';
import { useHotkeys } from '@/hooks/use-hotkeys';
import { DRAW_TOOLS, type DrawTool } from '@/components/map/draw-tools';
import type { Stamp } from '@/components/map/draw-toolbar';
import type { TextDraft } from '@/components/map/text-editor';

/** Выбранный инструмент с его настройками и клавиши карты: инструменты, толщина, отмена и повтор. */
export function useDrawTools({ undo, redo }: { undo: () => void; redo: () => void }) {
  const [tool, setTool] = useState<DrawTool>('pan');
  const [color, setColor] = useState<number>(DEFAULT_DRAW_COLOR);
  const [size, setSize] = useState<number>(DEFAULT_SIZE);
  const [stamp, setStamp] = useState<Stamp>({ type: 2, color: DEFAULT_COLOR, icon: DEFAULT_ICON, tooltip: '' });
  const [textDraft, setTextDraft] = useState<TextDraft | null>(null);

  const selectTool = (next: DrawTool) => {
    setTool(next);
    setTextDraft(null);
  };

  useHotkeys((e) => {
    if (e.ctrlKey || e.metaKey) {
      if (e.code === 'KeyZ' && !e.shiftKey) undo();
      else if (e.code === 'KeyY' || (e.code === 'KeyZ' && e.shiftKey)) redo();
      else return false;
      return true;
    }
    if (e.shiftKey) return false;

    const picked = DRAW_TOOLS.find(({ hotkey }) => e.code === `Key${hotkey}`);
    if (picked) selectTool(picked.id);
    // Без инструмента Escape не забираем: им закрывается окно маркера.
    else if (e.code === 'Escape' && tool !== 'pan') selectTool('pan');
    else if (e.code === 'BracketLeft') setSize((s) => Math.max(0, s - 1));
    else if (e.code === 'BracketRight') setSize((s) => Math.min(STROKE_WIDTHS.length - 1, s + 1));
    else return false;
    return true;
  });

  return {
    tool,
    selectTool,
    /** Инструмент, который сейчас перехватывает клики по карте. */
    activeTool: tool === 'pan' ? null : tool,
    color,
    setColor,
    size,
    setSize,
    stamp,
    setStamp,
    textDraft,
    setTextDraft,
  };
}
