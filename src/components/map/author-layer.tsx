import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Marker } from 'react-leaflet';
import type { Presence } from '@/app/cloud/presence';
import { gameToLatLng } from '@/map/coordinates';
import { roundPoint } from '@/map/drawings';
import { createCursorIcon } from '@/map/icons';
import { userColor } from '@/map/user-color';
import { DrawingLayer } from '@/components/map/drawing-layer';
import { DRAW_TOOLS } from '@/components/map/draw-tools';

interface AuthorLayerProps {
  author: Presence;
  /** Цвет и кегль набираемой подписи не передаются: берутся обычные. */
  color: number;
  size: number;
}

/** Курсор автора карты, открытой по ссылке, с инструментом в руке, и подпись, которую он набирает. */
function AuthorLayer({ author, color, size }: AuthorLayerProps) {
  const { t } = useTranslation();
  const { x, y, tool, text, user } = author;
  const held = DRAW_TOOLS.find((item) => item.id === tool && tool !== 'pan');
  const name = held ? `${user.name} · ${t(held.labelKey)}` : user.name;
  // Один значок на всё движение: новый пересоздавал бы курсор, и он бы дёргался.
  const icon = useMemo(() => createCursorIcon({ name, color: userColor(user.id) }), [name, user.id]);
  const textAt = text && gameToLatLng(text);

  return (
    <>
      {text && textAt && (
        <DrawingLayer
          drawings={[
            {
              id: 'typing',
              type: 'text',
              color,
              size,
              points: [roundPoint([textAt.lat, textAt.lng])],
              text: `${text.value}|`,
            },
          ]}
        />
      )}
      {x !== undefined && y !== undefined && (
        <Marker position={gameToLatLng({ x, y })} icon={icon} interactive={false} pmIgnore zIndexOffset={2000} />
      )}
    </>
  );
}

export { AuthorLayer };
