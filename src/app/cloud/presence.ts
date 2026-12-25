import { z } from 'zod';
import { pb } from '@/app/cloud/client';

const point = { x: z.number(), y: z.number() };

const presenceSchema = z.object({
  user: z.object({ id: z.string(), name: z.string() }),
  x: z.number().optional(),
  y: z.number().optional(),
  tool: z.string().optional(),
  object: z.string().optional(),
  /** Выбранный нод или замок. */
  node: z.number().optional(),
  /** Включённые слои карты. */
  layers: z.record(z.string(), z.boolean()).optional(),
  /** Скриншот, открытый во весь экран. */
  image: z.string().optional(),
  /** Что у автора на экране: середина и приближение. */
  view: z.object({ ...point, zoom: z.number() }).optional(),
  text: z.object({ ...point, value: z.string() }).optional(),
});

export type Presence = z.infer<typeof presenceSchema>;
/** Что отправляет автор; координаты игровые, без них курсора на карте нет. */
export type Cursor = Omit<Presence, 'user'>;

const topic = (mapId: string) => `presence/${mapId}`;

/** Возвращает, сколько людей получило курсор; `undefined`, если сервер этого не говорит. */
export async function sendCursor(mapId: string, cursor: Cursor): Promise<number | undefined> {
  const reply: unknown = await pb.send(`/api/maps/${mapId}/presence`, { method: 'POST', body: cursor });
  return z.object({ watchers: z.number() }).safeParse(reply).data?.watchers;
}

/**
 * Зовёт `onJoin`, когда к карте подключился зритель, и когда об этом можно было не услышать: в начале и после обрыва
 * связи.
 */
export function watchJoins(mapId: string, onJoin: () => void) {
  const subscriptions = [
    pb.realtime.subscribe(`watchers/${mapId}`, onJoin),
    pb.realtime.subscribe('PB_CONNECT', onJoin),
  ];
  void Promise.allSettled(subscriptions).then(onJoin);
  return () => {
    for (const subscription of subscriptions) void subscription.then((unsubscribe) => unsubscribe()).catch(() => {});
  };
}

export function watchCursors(mapId: string, onCursor: (presence: Presence) => void) {
  const subscription = pb.realtime.subscribe(topic(mapId), (data) => {
    const presence = presenceSchema.safeParse(data).data;
    if (presence) onCursor(presence);
  });
  return () => void subscription.then((unsubscribe) => unsubscribe()).catch(() => {});
}
