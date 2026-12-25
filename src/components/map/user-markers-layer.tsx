import { Marker, Tooltip } from 'react-leaflet';
import type { UserMarker } from '@/types/map';
import { getMarkerIcon, markerPopupOffset, type Peer } from '@/map/icons';

interface UserMarkersLayerProps {
  markers: UserMarker[];
  /** Маркер с открытым окном: обведён. */
  openedId: string | null;
  /** Чужая карта: не перетаскиваются, правый щелчок открывает карточку. */
  readOnly: boolean;
  /** Маркер, открытый у автора чужой карты. */
  edited?: { id: string; editor: Peer };
  onOpenCard: (id: string) => void;
  onOpenEditor: (id: string) => void;
  onMove: (id: string, position: { lat: number; lng: number }) => void;
}

function UserMarkersLayer({
  markers,
  openedId,
  readOnly,
  edited,
  onOpenCard,
  onOpenEditor,
  onMove,
}: UserMarkersLayerProps) {
  return markers.map((marker) => (
    <Marker
      key={`${marker.id}-${readOnly}`}
      position={marker.position}
      pmIgnore
      draggable={!readOnly && marker.draggable}
      icon={getMarkerIcon(marker, marker.id === openedId, marker.id === edited?.id ? edited.editor : undefined)}
      // Чтобы соседние маркеры не закрыли имя.
      zIndexOffset={marker.id === edited?.id ? 1000 : 0}
      eventHandlers={{
        click: () => onOpenCard(marker.id),
        contextmenu: (e) => {
          e.originalEvent.stopPropagation();
          (readOnly ? onOpenCard : onOpenEditor)(marker.id);
        },
        dragend: (e) => onMove(marker.id, e.target.getLatLng()),
      }}
    >
      {marker.title && marker.id !== openedId && (
        // Отступ читается только при создании подсказки, а высота значка зависит от типа.
        <Tooltip key={marker.type} className="marker-tooltip" direction="top" offset={markerPopupOffset(marker.type)}>
          {marker.title}
        </Tooltip>
      )}
    </Marker>
  ));
}

export { UserMarkersLayer };
