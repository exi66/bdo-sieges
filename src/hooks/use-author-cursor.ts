import { useEffect, useState } from 'react';
import { watchCursors, type Presence } from '@/app/cloud/presence';

/** Столько тишины — и автор считается ушедшим (он напоминает о себе каждые 2 секунды). */
const SILENCE = 12_000;

/** Курсор автора чужой карты; `null`, пока автора на ней нет. */
export function useAuthorCursor(mapId: string | undefined, owner: string | undefined) {
  const [cursor, setCursor] = useState<{ mapId: string; presence: Presence } | null>(null);

  useEffect(() => {
    if (!mapId) return;
    let timer: ReturnType<typeof setTimeout>;
    const stop = watchCursors(mapId, (presence) => {
      if (presence.user.id !== owner) return;
      clearTimeout(timer);
      timer = setTimeout(() => setCursor(null), SILENCE);
      setCursor({ mapId, presence });
    });
    return () => {
      clearTimeout(timer);
      stop();
      setCursor(null);
    };
  }, [mapId, owner]);

  return cursor && cursor.mapId === mapId ? cursor.presence : null;
}
