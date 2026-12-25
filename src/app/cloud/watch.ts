import { pb } from '@/app/cloud/client';
import { mapSchema, type CloudMap } from '@/app/cloud/maps';
import { boardFromRecords, readObjects, stampOf, type ServerBoard } from '@/app/cloud/objects';
import { boardItems, type Item } from '@/map/sync';

interface Handlers {
  /** Один объект изменили; `item: null` — удалили. */
  object: (id: string, item: Item | null, stamp: string) => void;
  /** Начинается чтение карты целиком; вернувшаяся функция получит прочитанное. */
  reading: () => (server: ServerBoard) => void;
  map: (map: CloudMap, stamp: string) => void;
}

/** Следит за облачной картой: правки приходят сразу. Возвращает отписку. */
export function watchMap(mapId: string, handlers: Handlers) {
  let stopped = false;
  let subscribed = false;
  const options = { query: { mapId } };

  // Пока подписки не было (начало, обрыв связи), события терялись: перечитываем целиком.
  const reload = async () => {
    const apply = handlers.reading();
    const server = await readObjects(mapId).catch(() => null);
    if (server && !stopped) apply(server);
  };

  const subscriptions = [
    pb.collection('objects').subscribe(
      '*',
      ({ action, record }) => {
        if (stopped || record.map !== mapId) return;
        if (action === 'delete') return handlers.object(record.id, null, stampOf(record));
        const [item] = boardItems(boardFromRecords([record]));
        if (item) handlers.object(record.id, item, stampOf(record));
      },
      { ...options, filter: pb.filter('map = {:map}', { map: mapId }) },
    ),
    pb.collection('maps').subscribe(
      mapId,
      ({ record }) => {
        const map = mapSchema.safeParse(record).data;
        if (map && !stopped) handlers.map(map, stampOf(record));
      },
      options,
    ),
    // Приходит при каждом подключении; первое перекрыто чтением после подписки.
    pb.realtime.subscribe('PB_CONNECT', () => subscribed && void reload()),
  ];
  void Promise.allSettled(subscriptions).then(async () => {
    await reload();
    subscribed = true;
  });

  return () => {
    stopped = true;
    for (const subscription of subscriptions) void subscription.then((unsubscribe) => unsubscribe()).catch(() => {});
  };
}
