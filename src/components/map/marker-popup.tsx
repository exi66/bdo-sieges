import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { Popup, useMapEvents } from 'react-leaflet';
import type L from 'leaflet';
import type { UserMarker } from '@/types/map';
import { markerPopupOffset } from '@/map/icons';

/** Ширина окна; на узком экране его ограничивает CSS. */
const WIDTH = 320;
/** Снизу лежит панель инструментов: окно не должно уезжать под неё. */
const TOOLBAR_HEIGHT = 90;

interface MarkerPopupProps {
  marker: UserMarker;
  label: string;
  onClose: () => void;
  autoPan: boolean;
  children: ReactNode;
}

/**
 * `Popup` Leaflet над маркером. Открытым управляет React: сам Leaflet его не закрывает, а щелчок по карте и
 * Escape вызывают `onClose`.
 */
function MarkerPopup({ marker, label, onClose, autoPan, children }: MarkerPopupProps) {
  const popup = useRef<L.Popup>(null);
  const [content, setContent] = useState<HTMLDivElement | null>(null);

  useMapEvents({ click: onClose });

  const onKeyDown = useEffectEvent((e: KeyboardEvent) => {
    // Escape сначала закрывает открытый поверх диалог.
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    if (!document.querySelector('[data-slot="dialog-content"]')) onClose();
  });

  useEffect(() => {
    const keydown = (e: KeyboardEvent) => onKeyDown(e);
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, []);

  // Высота меняется и без перерисовки Popup (режим карточки): пусть Leaflet подвинет карту, чтобы окно влезло.
  useEffect(() => {
    if (!content) return;
    const observer = new ResizeObserver(() => popup.current?.update());
    observer.observe(content);
    return () => observer.disconnect();
  }, [content]);

  return (
    <Popup
      ref={popup}
      position={marker.position}
      offset={markerPopupOffset(marker.type)}
      className="marker-popup"
      minWidth={WIDTH}
      maxWidth={WIDTH}
      closeButton={false}
      closeOnClick={false}
      closeOnEscapeKey={false}
      autoClose={false}
      autoPan={autoPan}
      autoPanPaddingTopLeft={[56, 8]}
      autoPanPaddingBottomRight={[8, TOOLBAR_HEIGHT]}
    >
      {/* role нужен, чтобы набранное в окне не считалось горячими клавишами.
          Щелчок не должен дойти до карты: нажатую кнопку React может убрать раньше, и Leaflet, не найдя её внутри
          окна, принял бы щелчок за щелчок по карте. */}
      <div ref={setContent} role="dialog" aria-label={label} onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </Popup>
  );
}

export { MarkerPopup };
