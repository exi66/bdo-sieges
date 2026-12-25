import { useEffect, useEffectEvent, useRef } from 'react';
import type L from 'leaflet';
import type { MapPoint } from '@/types/map';
import type { DrawTool } from '@/types/tools';
import { sendCursor, watchJoins, type Cursor } from '@/app/cloud/presence';
import { latLngToGame } from '@/map/coordinates';
import type { LayerVisibility } from '@/hooks/use-layer-visibility';

const INTERVAL = 100;
/** Пока смотрят: стоящий на месте автор напоминает о себе, иначе зритель сочтёт его ушедшим. */
const HEARTBEAT = 2000;

interface Doing {
  tool: DrawTool;
  /** Маркер, чьё окно открыто. */
  object?: string;
  /** Выбранный нод или замок. */
  node?: number;
  layers: LayerVisibility;
  /** Скриншот, открытый во весь экран. */
  image?: string;
  /** Подпись, которую набирают на карте. */
  text?: { at: MapPoint; value: string };
}

const toGame = (lat: number, lng: number) => {
  const { x, y } = latLngToGame({ lat, lng });
  return { x: Math.round(x), y: Math.round(y) };
};

/** Середина экрана и приближение: по ним зритель, следящий за автором, видит то же самое. */
function viewOf(map: L.Map) {
  const { lat, lng } = map.getCenter();
  return { ...toGame(lat, lng), zoom: map.getZoom() };
}

/** Автор карты, открытой по ссылке, показывает зрителям свой экран, курсор и чем занят. `mapId` нет — никто не смотрит. */
export function useShareCursor(map: L.Map | null, mapId: string | undefined, doing: Doing) {
  const position = useRef<ReturnType<typeof toGame> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Никто не смотрит: не шлём ничего, о пришедшем сообщит сервер. */
  const alone = useRef(false);

  const send = useEffectEvent(() => {
    timer.current = undefined;
    if (!mapId) return;
    const { tool, object, node, layers, image, text } = doing;
    const cursor: Cursor = {
      // Пока открыт маркер, мышь ходит по его окну, которого у зрителей нет: курсор им не показываем.
      ...(object ? {} : position.current),
      tool,
      object,
      node,
      layers,
      image,
      view: map ? viewOf(map) : undefined,
      text: text && { ...toGame(...text.at), value: text.value },
    };
    // Не дошёл один кадр — дойдёт следующий.
    void sendCursor(mapId, cursor).then(
      (watchers) => (alone.current = watchers === 0),
      () => {},
    );
  });

  /** Не чаще раза в INTERVAL, и всегда с последним положением. */
  const queue = useEffectEvent(() => {
    if (mapId && !alone.current) timer.current ??= setTimeout(send, INTERVAL);
  });

  /** Пришедший должен увидеть и стоящий на месте курсор, и открытый маркер. */
  const joined = useEffectEvent(() => {
    alone.current = false;
    queue();
  });

  /** Движения внутри окна маркера отправлять незачем. */
  const moved = useEffectEvent(() => {
    if (!doing.object) queue();
  });

  const layersKey = JSON.stringify(doing.layers);
  useEffect(() => {
    queue();
  }, [mapId, doing.tool, doing.object, doing.node, doing.image, layersKey, doing.text?.value, doing.text?.at]);

  useEffect(() => {
    if (!map || !mapId) return;
    alone.current = false;
    const container = map.getContainer();
    const move = (e: PointerEvent) => {
      const { lat, lng } = map.mouseEventToLatLng(e);
      position.current = toGame(lat, lng);
      moved();
    };
    const leave = () => {
      position.current = null;
      queue();
    };
    // На захвате: окна маркеров не пускают события дальше.
    container.addEventListener('pointermove', move, true);
    container.addEventListener('pointerleave', leave);
    // Экран двигают и без мыши над картой: кнопками масштаба, открытым окном.
    map.on('move', queue);
    // И из скрытой вкладки: автор мог как раз переключиться в окно, где смотрят его карту.
    const heartbeat = setInterval(() => {
      if (!alone.current) send();
    }, HEARTBEAT);
    const stopJoins = watchJoins(mapId, () => joined());
    return () => {
      stopJoins();
      container.removeEventListener('pointermove', move, true);
      container.removeEventListener('pointerleave', leave);
      map.off('move', queue);
      clearInterval(heartbeat);
      clearTimeout(timer.current);
      timer.current = undefined;
      // Уходя с карты, убираем свой курсор у зрителей.
      void sendCursor(mapId, {}).catch(() => {});
    };
  }, [map, mapId]);
}
