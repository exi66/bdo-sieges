import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import type { UserMarker } from '@/types/map';
import type { useBoard } from '@/hooks/use-board';
import type { MarkerWindowState } from '@/hooks/use-marker-popup';
import { MarkerEditor } from '@/components/map/marker-editor';
import { MarkerPopup } from '@/components/map/marker-popup';

// Карточка тянет за собой разбор markdown: грузится, когда её впервые открывают.
const MarkerCard = lazy(() => import('@/components/map/marker-card').then((m) => ({ default: m.MarkerCard })));

interface MarkerWindowProps {
  marker: UserMarker;
  kind: MarkerWindowState['kind'];
  board: ReturnType<typeof useBoard>;
  onOpenCard: () => void;
  onClose: () => void;
  /** Смотрим за автором: что у него открыто во весь экран. */
  stream?: { image: string | null; stop: () => void };
  onZoom: (image: string | null) => void;
}

/** Окно над маркером: его карточка или вид. */
function MarkerWindow({ marker, kind, board, onOpenCard, onClose, stream, onZoom }: MarkerWindowProps) {
  const { t } = useTranslation();

  return (
    <MarkerPopup
      // Свой на каждое окно: Leaflet заново ставит его и подвигает карту.
      key={`${board.mapId}-${marker.id}-${kind}`}
      marker={marker}
      label={marker.title || marker.tooltip || t('card.open')}
      onClose={onClose}
      // Экран двигает автор: своя подвижка под окно увела бы в сторону.
      autoPan={!stream}
    >
      {kind === 'editor' && !board.readOnly ? (
        <MarkerEditor
          marker={marker}
          onUpdate={(updates) => board.updateMarker(marker.id, updates)}
          onDelete={() => {
            board.remove({ markers: [marker.id] });
            onClose();
          }}
          onOpenCard={onOpenCard}
          onClose={onClose}
        />
      ) : (
        <Suspense>
          <MarkerCard
            marker={marker}
            readOnly={board.readOnly}
            onUpdate={(updates) => board.updateMarker(marker.id, updates)}
            onAddImages={(ids) => board.addImages(marker.id, ids)}
            onClose={onClose}
            stream={stream}
            onZoom={onZoom}
          />
        </Suspense>
      )}
    </MarkerPopup>
  );
}

export { MarkerWindow };
