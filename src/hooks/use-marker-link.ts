import { useEffect, useEffectEvent, useRef } from 'react';
import type L from 'leaflet';
import type { UserMarker } from '@/types/map';
import type { MarkerWindowState } from '@/hooks/use-marker-popup';
import { TILE_NATIVE_ZOOM } from '@/map/constants';

const linkedMarker = () => location.hash.slice(1) || null;

/** `#id` в адресе — открытый маркер: такая ссылка наводит карту на него и открывает карточку. */
export function useMarkerLink(
  map: L.Map | null,
  markers: UserMarker[],
  openedId: string | undefined,
  open: (popup: MarkerWindowState) => void,
) {
  /** Маркер из ссылки, до которого ещё не дошли: карты читаются не сразу. */
  const wanted = useRef(linkedMarker());
  const written = useRef(false);

  const focus = useEffectEvent(() => {
    const marker = markers.find((m) => m.id === wanted.current);
    if (!map || !marker) return;
    wanted.current = null;
    map.setView(marker.position, Math.max(map.getZoom(), TILE_NATIVE_ZOOM), { animate: false });
    open({ id: marker.id, kind: 'card' });
  });

  useEffect(() => focus(), [map, markers]);

  // Ссылку могут вставить и в уже открытую вкладку.
  useEffect(() => {
    const follow = () => {
      wanted.current = linkedMarker();
      focus();
    };
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);

  useEffect(() => {
    // Пока ничего не открывали, чужую ссылку в адресе не трогаем.
    if (!openedId && !written.current) return;
    const url = new URL(location.href);
    url.hash = openedId ?? '';
    history.replaceState(history.state, '', url);
    written.current = !!openedId;
    if (openedId) wanted.current = null;
  }, [openedId]);
}
