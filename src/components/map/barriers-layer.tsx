import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Marker, Polygon, useMap } from 'react-leaflet';
import L from 'leaflet';
import { z } from 'zod';
import { useGameToLatLng } from '@/components/map/node-layers';
import { useStored } from '@/hooks/use-stored';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';

// Только для разработки (в сборку не попадает, как и Geoman): границы из файлов игры, чтобы выбрать нужные для нод.
// Файл делает `python nodes.py --paz <Paz> barriers --out <этот проект>/src/data/dev/barriers.json` из bdo-map-tiles;
// выбранный барьер потом добавляется в основной файл `python nodes.py ... update <id нода>=<имя барьера> --file ...`.
// Строки здесь не переводятся: слой видит только разработчик.

type Kind = 'node' | 'territory' | 'old';

interface Barrier {
  name: string;
  kind: Kind;
  /** Номер области Node War под барьером и id нод этой области — подсказки из таблиц игры. */
  area: number | null;
  nodes: number[];
  polygon: [number, number][];
}

const KINDS: { kind: Kind; label: string }[] = [
  { kind: 'node', label: 'ноды (N_new)' },
  { kind: 'territory', label: 'территории (N_major_new)' },
  { kind: 'old', label: 'старые (N)' },
];

/** Рамка всего мира и подобное: шире этого (в игровых единицах) не рисуем. */
const MAX_SPAN = 2_000_000;

// Файла может не быть (он не в git): glob тогда пуст, и слой подсказывает, как его сделать.
const loadBarriers: (() => Promise<{ default: Barrier[] }>) | undefined = Object.values(
  import.meta.glob<{ default: Barrier[] }>('../../data/dev/barriers.json'),
)[0];

const colorOf = (name: string) => {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) % 360;
  return `hsl(${hash} 85% 62%)`;
};

const labelIcon = (barrier: Barrier) => {
  const hint = [
    barrier.area ? `обл. ${barrier.area}` : '',
    barrier.nodes.length ? `нода ${barrier.nodes.join(',')}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return L.divIcon({
    className: 'custom-marker',
    html: `<div style="color:${colorOf(barrier.name)}" class="-translate-x-1/2 -translate-y-1/2 text-center text-xs leading-tight font-semibold whitespace-nowrap text-shadow-md/90">
      ${barrier.name}${hint ? `<div class="text-[10px] font-normal opacity-90">${hint}</div>` : ''}
    </div>`,
    iconSize: [0, 0],
  });
};

function BarriersLayer() {
  const map = useMap();
  const toLatLng = useGameToLatLng();
  const [enabled, setEnabled] = useStored('dev-barriers', false, { schema: z.boolean() });
  const [kinds, setKinds] = useState<Record<Kind, boolean>>({ node: true, territory: true, old: false });
  const [query, setQuery] = useState('');
  const [barriers, setBarriers] = useState<Barrier[] | 'missing' | null>(loadBarriers ? null : 'missing');

  useEffect(() => {
    if (loadBarriers) void loadBarriers().then((module) => setBarriers(module.default));
  }, []);

  const shown = useMemo(() => {
    if (!enabled || !Array.isArray(barriers)) return [];
    const text = query.trim().toLowerCase();
    return barriers
      .filter((b) => kinds[b.kind])
      .filter((b) => !text || `${b.name} ${b.area ?? ''} ${b.nodes.join(' ')}`.toLowerCase().includes(text))
      .map((b) => {
        const xs = b.polygon.map((p) => p[0]);
        const zs = b.polygon.map((p) => p[1]);
        const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
        const ring = b.polygon.map(([x, y]) => toLatLng({ x, y }));
        const centre = toLatLng({
          x: xs.reduce((a, v) => a + v, 0) / xs.length,
          y: zs.reduce((a, v) => a + v, 0) / zs.length,
        });
        return { barrier: b, ring, centre, span };
      })
      .filter((item) => item.span <= MAX_SPAN);
  }, [barriers, enabled, kinds, query, toLatLng]);

  const panel = (
    <div
      ref={(el) => {
        if (el) {
          L.DomEvent.disableClickPropagation(el);
          L.DomEvent.disableScrollPropagation(el);
        }
      }}
      className="absolute bottom-8 left-2.5 z-1100 w-56 space-y-2 border bg-popover/90 p-3 text-xs text-popover-foreground shadow backdrop-blur"
    >
      <label className="flex items-center gap-2 font-medium">
        <Checkbox checked={enabled} onCheckedChange={(checked) => setEnabled(checked)} />
        Барьеры игры (dev)
      </label>
      {enabled && barriers === 'missing' && (
        <p className="text-muted-foreground">
          Нет src/data/dev/barriers.json: <code>python nodes.py --paz … barriers --out …</code> в bdo-map-tiles.
        </p>
      )}
      {enabled && Array.isArray(barriers) && (
        <>
          {KINDS.map(({ kind, label }) => (
            <label key={kind} className="flex items-center gap-2 font-normal">
              <Checkbox
                checked={kinds[kind]}
                onCheckedChange={(checked) => setKinds((prev) => ({ ...prev, [kind]: checked }))}
              />
              {label}
            </label>
          ))}
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.stopPropagation()}
            placeholder="имя, область, id ноды"
            className="h-7 text-xs"
          />
          <p className="text-muted-foreground">Показано: {shown.length}</p>
        </>
      )}
    </div>
  );

  return (
    <>
      {shown.map(({ barrier, ring }) => (
        <Polygon
          key={barrier.name}
          positions={ring}
          interactive={false}
          pmIgnore
          pathOptions={{ color: colorOf(barrier.name), weight: 2, fill: false }}
        />
      ))}
      {shown.map(({ barrier, centre }) => (
        <Marker
          key={`${barrier.name}-label`}
          position={centre}
          icon={labelIcon(barrier)}
          interactive={false}
          pmIgnore
        />
      ))}
      {createPortal(panel, map.getContainer())}
    </>
  );
}

export { BarriersLayer };
