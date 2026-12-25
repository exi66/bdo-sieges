import { ArrowUpRight, Circle, Eraser, Hand, Highlighter, MapPin, Pencil, Slash, Square, Type } from 'lucide-react';
import type { DrawTool } from '@/types/tools';

/** `hotkey` — буква на латинской раскладке; сравнивается по `event.code`, поэтому работает и на русской. */
export const DRAW_TOOLS = [
  { id: 'pan', icon: Hand, labelKey: 'draw.pan', hotkey: 'V' },
  { id: 'pen', icon: Pencil, labelKey: 'draw.pen', hotkey: 'P' },
  { id: 'highlight', icon: Highlighter, labelKey: 'draw.highlight', hotkey: 'H' },
  { id: 'line', icon: Slash, labelKey: 'draw.line', hotkey: 'L' },
  { id: 'arrow', icon: ArrowUpRight, labelKey: 'draw.arrow', hotkey: 'A' },
  { id: 'rect', icon: Square, labelKey: 'draw.rect', hotkey: 'R' },
  { id: 'circle', icon: Circle, labelKey: 'draw.circle', hotkey: 'O' },
  { id: 'text', icon: Type, labelKey: 'draw.text', hotkey: 'T' },
  { id: 'marker', icon: MapPin, labelKey: 'draw.marker', hotkey: 'M' },
  { id: 'erase', icon: Eraser, labelKey: 'draw.erase', hotkey: 'E' },
] as const satisfies readonly { id: DrawTool; icon: unknown; labelKey: string; hotkey: string }[];
