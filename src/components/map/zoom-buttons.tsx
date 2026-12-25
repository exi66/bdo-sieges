import { useCallback, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import type { Map } from 'leaflet';
import { Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';
import { Tip } from '@/components/tip';

/** Кнопки масштаба вместо стандартных из Leaflet. Стоят вне карты, чтобы клики не доставались ей. */
function ZoomButtons({ map, disabled }: { map: Map; disabled: boolean }) {
  const { t } = useTranslation();
  const subscribe = useCallback(
    (onChange: () => void) => {
      map.on('zoomend', onChange);
      return () => {
        map.off('zoomend', onChange);
      };
    },
    [map],
  );
  const zoom = useSyncExternalStore(subscribe, () => map.getZoom());

  return (
    <ButtonGroup orientation="vertical" className="absolute top-2.5 left-2.5 z-10 bg-popover/90 shadow backdrop-blur">
      <Tip content={t('zoom_in')} side="right">
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label={t('zoom_in')}
          disabled={disabled || zoom >= map.getMaxZoom()}
          onClick={() => map.zoomIn()}
        >
          <Plus />
        </Button>
      </Tip>
      <Tip content={t('zoom_out')} side="right">
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label={t('zoom_out')}
          disabled={disabled || zoom <= map.getMinZoom()}
          onClick={() => map.zoomOut()}
        >
          <Minus />
        </Button>
      </Tip>
    </ButtonGroup>
  );
}

export { ZoomButtons };
