import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { z } from 'zod';
import type { Current } from '@/hooks/use-board';
import { currentUser } from '@/app/cloud/client';
import { MAP_PARAM, readMap, type Visibility } from '@/app/cloud/maps';
import { watchMap } from '@/app/cloud/watch';
import { flushWriter, getWriter, hasUnsaved, openWriter } from '@/app/cloud/writer';
import { useAuth } from '@/hooks/use-auth';
import { readUnsent } from '@/app/outbox';
import { createHistory } from '@/map/history';
import { patchHistory, rebase, type Patch } from '@/map/sync';
import { readStored, writeStored } from '@/lib/storage';

/** Открытая последней облачная карта; `null`, если последней была локальная. */
const CLOUD_KEY = 'cloud-map';
const FAILURE_SHOWN_FOR = 6000;

const linkedMap = () => new URLSearchParams(location.search).get(MAP_PARAM);

/** Карта, с которой начать: из ссылки или открытая в прошлый раз. */
export const rememberedCloudMap = () => linkedMap() ?? readStored(CLOUD_KEY, z.string().nullable());

/** Ссылка на карту остаётся в адресе, только пока открыта она сама. */
function dropLink(shownId: string) {
  const linked = linkedMap();
  if (!linked || linked === shownId) return;
  const url = new URL(location.href);
  url.searchParams.delete(MAP_PARAM);
  history.replaceState(null, '', url);
}

/** Облачная сторона открытой карты: чтение, запись своих правок и слежка за чужими. */
export function useCloudMap(current: Current | null, setCurrent: Dispatch<SetStateAction<Current | null>>) {
  const user = useAuth();
  /** Читаем карту из облака. */
  const [opening, setOpening] = useState(false);
  const [openFailed, setOpenFailed] = useState(false);
  /** Изменения не доходят до сервера. */
  const [syncFailed, setSyncFailed] = useState(false);
  const request = useRef(0);
  /** Чужую карту можно только смотреть. */
  const readOnly = !!current?.cloud && current.cloud.owner !== user?.id;

  /** `false`, если прочитать не вышло: тогда остаётся то, что было. */
  const openCloud = useCallback(
    async (id: string) => {
      const started = ++request.current;
      setOpening(true);
      setOpenFailed(false);
      try {
        // Иначе прочитали бы карту без своих последних правок.
        if (!(await flushWriter(id))) throw new Error('unsaved changes');
        const map = await readMap(id);
        if (started !== request.current) return true;
        let shown = { title: map.title, board: map.board };
        if (map.owner === currentUser()?.id) {
          // Не дошедшее в прошлый раз накладывается на то, что на сервере сейчас, и отправляется.
          const unsent = await readUnsent(id).catch(() => undefined);
          if (started !== request.current) return true;
          const writer = openWriter(id, shown, map.stamps, setSyncFailed);
          if (unsent) {
            shown = {
              title: unsent.title === unsent.baseTitle ? map.title : unsent.title,
              board: rebase(unsent.base, unsent.board, map.board),
            };
            writer.want(shown);
          }
        }
        setSyncFailed(false);
        setCurrent({
          id,
          title: shown.title,
          created: 0,
          history: createHistory(shown.board),
          cloud: { owner: map.owner, visibility: map.visibility },
        });
        writeStored(CLOUD_KEY, id);
        dropLink(id);
        return true;
      } catch {
        if (started === request.current) setOpenFailed(true);
        return false;
      } finally {
        if (started === request.current) setOpening(false);
      }
    },
    [setCurrent],
  );

  /** Открыта локальная карта: начатое чтение облачной больше не нужно. */
  const leaveCloud = useCallback((shownId: string) => {
    request.current++;
    setOpening(false);
    setSyncFailed(false);
    writeStored(CLOUD_KEY, null);
    dropLink(shownId);
  }, []);

  useEffect(() => {
    if (!current?.cloud || readOnly) return;
    getWriter(current.id)?.want({ title: current.title, board: current.history.present });
  }, [current, readOnly]);

  // Открытая карта, доступная по ссылке, всегда в адресе: его можно просто скопировать и отправить.
  // `null` — карта закрыта для всех, `undefined` — открыта не облачная.
  const linkId = current?.cloud ? (current.cloud.visibility === 'private' ? null : current.id) : undefined;
  useEffect(() => {
    if (linkId === undefined) return;
    const url = new URL(location.href);
    if (linkId) url.searchParams.set(MAP_PARAM, linkId);
    else url.searchParams.delete(MAP_PARAM);
    history.replaceState(history.state, '', url);
  }, [linkId]);

  const watchedId = current?.cloud ? current.id : undefined;
  useEffect(() => {
    if (!watchedId) return;
    const update = (change: (c: Current) => Current) =>
      setCurrent((c) => (c?.cloud && c.id === watchedId ? change(c) : c));
    const patch = (patches: Patch[]) => update((c) => ({ ...c, history: patchHistory(c.history, patches) }));
    // У своей карты чужие изменения (с другого устройства) пропускает запись: незаписанное здесь важнее.
    const writer = readOnly ? undefined : getWriter(watchedId);
    return watchMap(watchedId, {
      object: (id, item, stamp) => {
        const change = writer ? writer.remote(id, item, stamp) : { id, item, added: true };
        if (change) patch([change]);
      },
      reading: () => {
        const since = writer?.mark() ?? 0;
        return ({ board, stamps }) => {
          if (writer) patch(writer.reconcile(board, stamps, since));
          else update((c) => ({ ...c, history: { ...c.history, present: board } }));
        };
      },
      map: ({ title, visibility }, stamp) => {
        const renamed = writer ? writer.remoteTitle(title, stamp) : true;
        update((c) => ({ ...c, title: renamed ? title : c.title, cloud: { ...c.cloud!, visibility } }));
      },
    });
  }, [watchedId, readOnly, setCurrent]);

  useEffect(() => {
    if (!openFailed) return;
    const timer = setTimeout(() => setOpenFailed(false), FAILURE_SHOWN_FOR);
    return () => clearTimeout(timer);
  }, [openFailed]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => hasUnsaved() && e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  const setVisibility = (visibility: Visibility) =>
    setCurrent((c) => (c?.cloud ? { ...c, cloud: { ...c.cloud, visibility } } : c));

  return { readOnly, opening, openFailed, syncFailed, openCloud, leaveCloud, setVisibility };
}
