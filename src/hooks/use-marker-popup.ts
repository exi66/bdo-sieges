import { useState } from 'react';
import type { UserMarker } from '@/types/map';

/** Открытое окно маркера: карточка (щелчок) или вид (правый щелчок). */
export interface MarkerWindowState {
  id: number;
  kind: 'card' | 'editor';
}

export function useMarkerPopup(markers: UserMarker[]) {
  const [popup, setPopup] = useState<MarkerWindowState | null>(null);

  return {
    popup,
    /** Маркер открытого окна; после удаления или смены карты его нет. */
    marker: markers.find((m) => m.id === popup?.id),
    open: setPopup,
    /** Повторный щелчок тем же способом закрывает окно. */
    toggle: ({ id, kind }: MarkerWindowState) =>
      setPopup((current) => (current?.id === id && current.kind === kind ? null : { id, kind })),
    close: () => setPopup(null),
  };
}
