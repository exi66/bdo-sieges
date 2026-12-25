import { useEffect, useEffectEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isMapFile } from '@/app/open-map-file';
import { Frame } from '@/components/frame';

interface MapDropProps {
  onFile: (file: File) => void;
  /** Бросили не файл карты. */
  onWrongFile: () => void;
}

const hasFiles = (data: DataTransfer | null): data is DataTransfer => !!data?.types.includes('Files');

/** Ловит файл карты, перетащенный на страницу или вставленный по Ctrl+V. */
function MapDrop({ onFile, onWrongFile }: MapDropProps) {
  const { t } = useTranslation();
  const [dragging, setDragging] = useState(false);

  const drop = useEffectEvent((e: DragEvent) => {
    setDragging(false);
    if (!hasFiles(e.dataTransfer)) return;
    const file = [...e.dataTransfer.files].find(isMapFile);
    // Картинки, брошенные в карточку маркера, она уже забрала.
    const taken = e.defaultPrevented;
    // Иначе браузер откроет файл вместо страницы.
    e.preventDefault();
    if (file) onFile(file);
    else if (!taken) onWrongFile();
  });

  const paste = useEffectEvent((e: ClipboardEvent) => {
    const file = [...(e.clipboardData?.files ?? [])].find(isMapFile);
    if (!file) return;
    e.preventDefault();
    onFile(file);
  });

  useEffect(() => {
    const over = (e: DragEvent) => {
      if (!hasFiles(e.dataTransfer)) return;
      e.preventDefault();
      // Над окном маркера бросают скриншоты — подсветка карты там ни к чему.
      setDragging(!(e.target instanceof Element && e.target.closest('.marker-popup')));
    };
    const leave = (e: DragEvent) => {
      if (!e.relatedTarget) setDragging(false);
    };
    // Браузер может закончить перетаскивание молча; первое движение указателя говорит, что оно кончилось.
    const end = () => setDragging(false);
    const onDrop = (e: DragEvent) => drop(e);
    const onPaste = (e: ClipboardEvent) => paste(e);

    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', onDrop);
    window.addEventListener('pointermove', end);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', onDrop);
      window.removeEventListener('pointermove', end);
      window.removeEventListener('paste', onPaste);
    };
  }, []);

  return (
    dragging && (
      <div className="pointer-events-none absolute inset-3 z-30 flex items-center justify-center border-2 border-dashed border-primary bg-background/80">
        <Frame className="px-4 py-2 text-lg font-medium">{t('maps.drop_here')}</Frame>
      </div>
    )
  );
}

export { MapDrop };
