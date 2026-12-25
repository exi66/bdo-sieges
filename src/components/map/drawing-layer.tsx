import { useState } from 'react';
import { Circle, Marker, Polyline, Rectangle, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import type { Drawing } from '@/types/map';
import { arrowHead, strokeWidth, TEXT_SIZES } from '@/map/drawings';
import { escapeHtml } from '@/map/markers';

/** Нарисованные фигуры. Они не интерактивны: ластик сам ищет, что под курсором. */
function DrawingLayer({ drawings }: { drawings: Drawing[] }) {
  return drawings.map((drawing) => <Shape key={drawing.id} drawing={drawing} />);
}

function Shape({ drawing }: { drawing: Drawing }) {
  const { type, points } = drawing;
  const [a, b = points[0]] = points;
  // Цвет берётся из CSS (color-N): className читается только при создании слоя, а цвет фигуры не меняется.
  const style = {
    className: `map-shape color-${drawing.color}`,
    weight: strokeWidth(drawing),
    opacity: type === 'highlight' ? 0.45 : 1,
    fill: false,
    interactive: false,
    pmIgnore: true,
  };

  if (type === 'text') {
    const icon = L.divIcon({
      className: 'map-text',
      iconSize: [0, 0],
      html: `<span class="color-${drawing.color}" style="font-size:${TEXT_SIZES[drawing.size]}px">${escapeHtml(drawing.text ?? '')}</span>`,
    });
    // Поверх значков нодов: иначе подпись под ними не прочитать.
    return <Marker position={a} icon={icon} interactive={false} pmIgnore zIndexOffset={1000} />;
  }
  if (type === 'rect') return <Rectangle bounds={[a, b]} {...style} />;
  if (type === 'circle') return <Circle center={a} radius={Math.hypot(b[0] - a[0], b[1] - a[1])} {...style} />;
  return (
    <>
      <Polyline positions={points} {...style} />
      {type === 'arrow' && <ArrowHead drawing={drawing} style={style} />}
    </>
  );
}

/** Наконечник задан в экранных пикселях, поэтому пересчитывается после смены зума. */
function ArrowHead({ drawing, style }: { drawing: Drawing; style: L.PolylineOptions }) {
  const map = useMap();
  const [zoom, setZoom] = useState(() => map.getZoom());
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) });

  const [from, to = from] = drawing.points.map((p) => map.project(p, zoom));
  const head = arrowHead(from, to, strokeWidth(drawing)).map((p) => map.unproject([p.x, p.y], zoom));
  return <Polyline positions={head} {...style} />;
}

export { DrawingLayer };
