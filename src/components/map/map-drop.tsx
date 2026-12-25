import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { useBoard } from '@/hooks/use-board';
import { isEmptyBoard } from '@/lib/map/board';
import { isMapFile, openMapFile } from '@/lib/map/open-map-file';
import { Loader } from '@/components/loader';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface MapDropProps {
  board: ReturnType<typeof useBoard>;
  /** Файл принят: открытые окна карты пора закрыть. */
  onFile: () => void;
}

type Opened = NonNullable<Awaited<ReturnType<typeof openMapFile>>>;

const hasFiles = (data: DataTransfer | null): data is DataTransfer => !!data?.types.includes('Files');

/** Файл карты, перетащенный на страницу или вставленный по Ctrl+V. Непустую карту заменяют только с согласия. */
function MapDrop({ board, onFile }: MapDropProps) {
  const { t } = useTranslation();
  const [dragging, setDragging] = useState(false);
  const [reading, setReading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState<Opened | null>(null);
  const cancel = useRef<HTMLButtonElement>(null);

  const replace = (opened: Opened) => {
    board.replace(opened.board);
    board.renameMap(opened.title);
    setPending(null);
  };

  // Пустую карту заменять не жалко: спрашивать не о чем.
  const receive = useEffectEvent((opened: Opened) => {
    if (isEmptyBoard(board)) replace(opened);
    else setPending(opened);
  });

  const read = useEffectEvent(async (file: File) => {
    // Пока карты читаются или идёт прошлый файл, новый не берём.
    if (!board.mapId || reading) return;
    onFile();
    setFailed(false);
    setPending(null);
    setReading(true);
    const opened = await openMapFile(file);
    setReading(false);
    // За время чтения карту могли изменить: проверяет уже свежий обработчик.
    if (opened) receive(opened);
    else setFailed(true);
  });

  const drop = useEffectEvent((e: DragEvent) => {
    setDragging(false);
    if (!hasFiles(e.dataTransfer)) return;
    const file = [...e.dataTransfer.files].find(isMapFile);
    // Картинки, брошенные в карточку маркера, она уже забрала.
    const taken = e.defaultPrevented;
    // Иначе браузер откроет файл вместо страницы.
    e.preventDefault();
    if (file) void read(file);
    else if (!taken) setFailed(true);
  });

  const paste = useEffectEvent((e: ClipboardEvent) => {
    const file = [...(e.clipboardData?.files ?? [])].find(isMapFile);
    if (!file) return;
    e.preventDefault();
    void read(file);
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

  useEffect(() => {
    if (!failed) return;
    const timer = setTimeout(() => setFailed(false), 4000);
    return () => clearTimeout(timer);
  }, [failed]);

  return (
    <>
      {dragging && (
        <div className="pointer-events-none absolute inset-3 z-30 flex items-center justify-center border-2 border-dashed border-primary bg-background/80">
          <p className="border bg-popover px-4 py-2 text-lg font-medium text-popover-foreground shadow">
            {t('maps.drop_here')}
          </p>
        </div>
      )}
      {reading && <Loader label={t('loading.file')} />}
      {failed && (
        <p
          role="alert"
          className="absolute top-2 left-1/2 z-30 -translate-x-1/2 border bg-popover px-3 py-1 text-xs text-destructive shadow"
        >
          {t('maps.file_error')}
        </p>
      )}
      <Dialog open={!!pending} onOpenChange={(open) => !open && setPending(null)}>
        <DialogContent initialFocus={cancel}>
          <DialogHeader>
            <DialogTitle>{t('maps.replace_title')}</DialogTitle>
            <DialogDescription>
              {pending &&
                t('import_found', { markers: pending.board.markers.length, drawings: pending.board.drawings.length })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button ref={cancel} variant="ghost" onClick={() => setPending(null)}>
              {t('cancel')}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                if (!pending) return;
                board.createMap(pending.title, pending.board);
                setPending(null);
              }}
            >
              {t('maps.as_new')}
            </Button>
            <Button onClick={() => pending && replace(pending)}>{t('maps.replace')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export { MapDrop };
