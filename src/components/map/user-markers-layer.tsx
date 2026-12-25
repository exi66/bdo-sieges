import { Marker, Tooltip } from 'react-leaflet';
import type { UserMarker } from '@/types/map';
import { getMarkerIcon } from '@/lib/map/icons';

interface UserMarkersLayerProps {
  markers: UserMarker[];
  /** Маркер с открытым окном: обведён. */
  openedId: number | null;
  onOpenCard: (id: number) => void;
  onOpenEditor: (id: number) => void;
  onMove: (id: number, position: { lat: number; lng: number }) => void;
}

function UserMarkersLayer({ markers, openedId, onOpenCard, onOpenEditor, onMove }: UserMarkersLayerProps) {
  return markers.map((marker) => (
    <Marker
      key={marker.id}
      position={marker.position}
      pmIgnore
      draggable={marker.draggable}
      icon={getMarkerIcon(marker, marker.id === openedId)}
      eventHandlers={{
        click: () => onOpenCard(marker.id),
        contextmenu: (e) => {
          e.originalEvent.stopPropagation();
          onOpenEditor(marker.id);
        },
        dragend: (e) => onMove(marker.id, e.target.getLatLng()),
      }}
    >
      {marker.title && marker.id !== openedId && (
        <Tooltip direction="top" offset={[0, -44]}>
          {marker.title}
        </Tooltip>
      )}
    </Marker>
  ));
}

export { UserMarkersLayer };
