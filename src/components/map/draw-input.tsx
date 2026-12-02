import { useEffect, useEffectEvent, useState } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import type { Board, MapPoint } from '@/types/map';
import type { NewDrawing } from '@/hooks/use-board';
import { hitDrawing, roundPoint, type Pixel } from '@/lib/map/drawings';
import { DrawingLayer } from '@/components/map/drawing-layer';
import type { DrawTool } from '@/components/map/draw-tools';

interface DrawInputProps {
  tool: Exclude<DrawTool, 'pan'>;
  color: number;
  size: number;
  board: Board;
  onDraw: (drawing: NewDrawing) => void;
  onErase: (ids: { markers?: number[]; drawings?: number[] }, gesture: string) => void;
  onText: (at: MapPoint, screen: Pixel) => void;
  onStamp: (at: MapPoint) => void;
}

/** Жесты рисования поверх карты: левая кнопка или палец рисует, средняя кнопка двигает карту. */
function DrawInput(props: DrawInputProps) {
  const map = useMap();
  const [draft, setDraft] = useState<NewDrawing | null>(null);
  const { tool, board } = props;

  const start = useEffectEvent((down: PointerEvent) => {
    const { color, size, onDraw, onErase, onText, onStamp } = props;
    const toPoint = (e: PointerEvent): MapPoint => {
      const { lat, lng } = map.mouseEventToLatLng(e);
      return roundPoint([lat, lng]);
    };
    const origin = toPoint(down);

    if (tool === 'text') return onText(origin, map.mouseEventToContainerPoint(down));
    if (tool === 'marker') return onStamp(origin);

    const gestureKey = `erase-${down.timeStamp}`;
    // Уже стёртое повторно не отправляем: пропсы в замыкании — на начало жеста.
    const erased = new Set<string>();
    const erase = (e: PointerEvent) => {
      const at = map.mouseEventToContainerPoint(e);
      const project = (p: MapPoint) => map.latLngToContainerPoint(p);
      const drawings = board.drawings
        .filter((d) => !erased.has(`d${d.id}`) && hitDrawing(d, at, project))
        .map((d) => d.id);
      const markers = board.markers
        .filter((m) => {
          // Значок маркера стоит над своей точкой привязки.
          const p = map.latLngToContainerPoint(m.position);
          return !erased.has(`m${m.id}`) && Math.abs(at.x - p.x) <= 14 && at.y - p.y <= 4 && p.y - at.y <= 40;
        })
        .map((m) => m.id);
      if (!drawings.length && !markers.length) return;
      drawings.forEach((id) => erased.add(`d${id}`));
      markers.forEach((id) => erased.add(`m${id}`));
      onErase({ drawings, markers }, gestureKey);
    };

    let points: MapPoint[] = [origin];
    const freehand = tool === 'pen' || tool === 'highlight';
    const move = (e: PointerEvent) => {
      if (e.pointerId !== down.pointerId) return;
      if (tool === 'erase') return erase(e);
      points = freehand ? [...points, toPoint(e)] : [origin, toPoint(e)];
      setDraft({ type: tool, color, size, points });
    };
    // Второй палец — это щипок для зума: начатый штрих отбрасываем. Само начальное нажатие ещё всплывает до window.
    const second = (e: PointerEvent) => {
      if (e.pointerId !== down.pointerId) stop();
    };
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', stop);
      window.removeEventListener('pointerdown', second);
      setDraft(null);
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== down.pointerId) return;
      stop();
      if (tool === 'erase') return;
      const pixels = points.map((p) => map.latLngToContainerPoint(p));
      // Щелчок без движения фигуры не создаёт.
      if (!pixels.some((p) => p.distanceTo(pixels[0]) > 3)) return;
      // Лишние точки свободной линии убираем: рисунок тот же, а код экспорта короче.
      const saved = freehand
        ? L.LineUtil.simplify(pixels, 1).map((p) => {
            const { lat, lng } = map.containerPointToLatLng(p);
            return roundPoint([lat, lng]);
          })
        : points;
      onDraw({ type: tool, color, size, points: saved });
    };

    if (tool === 'erase') erase(down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', stop);
    window.addEventListener('pointerdown', second);
  });

  useEffect(() => {
    const container = map.getContainer();
    map.dragging.disable();
    container.classList.add('map-drawing');

    const onDown = (e: PointerEvent) => {
      if ((e.target as Element).closest('.leaflet-control-container')) return;
      if (e.button === 1) {
        e.preventDefault();
        let last = { x: e.clientX, y: e.clientY };
        const pan = (m: PointerEvent) => {
          map.panBy([last.x - m.clientX, last.y - m.clientY], { animate: false });
          last = { x: m.clientX, y: m.clientY };
        };
        const end = () => {
          window.removeEventListener('pointermove', pan);
          window.removeEventListener('pointerup', end);
        };
        window.addEventListener('pointermove', pan);
        window.addEventListener('pointerup', end);
        return;
      }
      if (e.button !== 0 || !e.isPrimary) return;
      // Без этого браузер начал бы выделять текст, а поле подписи сразу потеряло бы фокус.
      e.preventDefault();
      start(e);
    };

    container.addEventListener('pointerdown', onDown);
    return () => {
      container.removeEventListener('pointerdown', onDown);
      container.classList.remove('map-drawing');
      map.dragging.enable();
    };
  }, [map]);

  return draft && <DrawingLayer key={draft.color} drawings={[{ ...draft, id: 0 }]} />;
}

export { DrawInput };
