import { useEffect, useEffectEvent, useState } from 'react';
import type L from 'leaflet';
import type { Presence } from '@/app/cloud/presence';
import { gameToLatLng } from '@/map/coordinates';

/**
 * Зритель чужой карты может смотреть за автором, как трансляцию: видит его экран, а сам ничего не трогает.
 * `stream` — то, что сейчас показывать; `null`, если не следим или автора на карте нет.
 */
export function useFollowAuthor(map: L.Map | null, author: Presence | null) {
  const [following, setFollowing] = useState(false);
  const stream = following ? author : null;
  const view = stream?.view;

  const follow = useEffectEvent(() => {
    if (map && view) map.setView(gameToLatLng(view), view.zoom);
  });

  useEffect(() => follow(), [map, view?.x, view?.y, view?.zoom]);

  return { following, stream, toggle: () => setFollowing((on) => !on), stop: () => setFollowing(false) };
}
