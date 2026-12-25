import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileUp, Trash2 } from 'lucide-react';
import type { Board } from '@/types/map';
import type { useBoard } from '@/hooks/use-board';
import { loadImage } from '@/app/image-store';
import { MAP_FILE_EXTENSION, MAX_MAP_TITLE_LENGTH, packMap } from '@/map/map-file';
import { openMapFile } from '@/app/open-map-file';
import { decodeShareCode } from '@/map/share-code';
import { Loader } from '@/components/loader';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { DialogFrame } from '@/components/dialog-frame';
import { FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';

interface MapsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  board: ReturnType<typeof useBoard>;
}

/** Прочитанное из файла или старого кода ждёт выбора: новой картой или в текущую. */
interface Pending {
  title: string;
  board: Board;
}

/** Черта с «или» между способами открыть карту. */
function Or({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
      <Separator className="flex-1" />
      {label}
      <Separator className="flex-1" />
    </div>
  );
}

function MapsDialog({ open, onOpenChange, board }: MapsDialogProps) {
  const { t } = useTranslation();
  const [code, setCode] = useState('');
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState<'maps.file_error' | 'import_error' | null>(null);
  const [done, setDone] = useState(0);
  /** Файл несут над зоной окна. */
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState<'loading.file' | 'loading.save' | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const latestImport = useRef('');

  const name = (title: string) => title || t('maps.untitled');

  const reset = () => {
    latestImport.current = '';
    setCode('');
    setPending(null);
    setError(null);
  };

  const saveFile = async () => {
    setBusy('loading.save');
    const bytes = await packMap(board, board.title, loadImage);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([bytes], { type: 'application/zip' }));
    link.download = (board.title.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'map') + MAP_FILE_EXTENSION;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    setBusy(null);
  };

  const openFile = async (file: File) => {
    reset();
    setBusy('loading.file');
    const opened = await openMapFile(file);
    setBusy(null);
    if (opened) setPending(opened);
    else setError('maps.file_error');
  };

  const readCode = async (value: string) => {
    reset();
    latestImport.current = value;
    setCode(value);
    if (!value.trim()) return;
    const decoded = await decodeShareCode(value);
    // Пока шло декодирование, поле могли изменить — результат устарел.
    if (latestImport.current !== value) return;
    if (decoded) setPending({ title: '', board: decoded });
    else setError('import_error');
  };

  const apply = (use: (imported: Pending) => void) => {
    if (!pending) return;
    use(pending);
    reset();
    setDone((n) => n + 1);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Невыбранное при закрытии отбрасывается.
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <DialogFrame title={t('maps.title')}>
        {/* pb-px: нажатая кнопка сдвигается на пиксель, и без запаса появляется прокрутка. */}
        <ul className="flex max-h-48 flex-col gap-1 overflow-y-auto pb-px">
          {board.maps.map((map) => {
            const current = map.id === board.mapId;
            const label = name(current ? board.title : map.title);
            return (
              <li key={map.id} className="flex gap-1">
                <Button
                  variant={current ? 'secondary' : 'ghost'}
                  size="sm"
                  className="min-w-0 flex-1 justify-start"
                  aria-current={current}
                  onClick={() => board.openMap(map.id)}
                >
                  <span className="truncate">{label}</span>
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t('maps.delete', { name: label })}
                  onClick={() => confirm(t('maps.delete_confirm', { name: label })) && board.deleteMap(map.id)}
                >
                  <Trash2 />
                </Button>
              </li>
            );
          })}
        </ul>
        <Button variant="outline" size="sm" onClick={() => board.createMap()}>
          {t('maps.create')}
        </Button>

        <div className="space-y-1">
          <FieldLabel htmlFor="map-title" className="text-muted-foreground">
            {t('maps.name')}
          </FieldLabel>
          <Input
            id="map-title"
            placeholder={t('maps.untitled')}
            value={board.title}
            maxLength={MAX_MAP_TITLE_LENGTH}
            onChange={(e) => board.renameMap(e.target.value)}
          />
        </div>

        <Button size="sm" onClick={() => void saveFile()}>
          {t('maps.save_file')}
        </Button>

        <Or label={t('maps.or')} />

        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            // Иначе файл заберёт и карта под окном.
            e.preventDefault();
            e.stopPropagation();
            setOver(false);
            const file = e.dataTransfer.files[0];
            if (file) void openFile(file);
          }}
          className={cn(
            'flex w-full cursor-pointer flex-col items-center gap-2 border-2 border-dashed px-4 py-6 text-center transition-colors',
            over ? 'border-primary bg-primary/10' : 'hover:border-foreground/30 hover:bg-muted/50',
          )}
        >
          <FileUp className="size-7 text-muted-foreground" />
          <span className="text-sm font-medium">{t('maps.dropzone')}</span>
          <span className="text-xs text-muted-foreground">{MAP_FILE_EXTENSION}</span>
        </button>
        <input
          ref={fileInput}
          type="file"
          accept={MAP_FILE_EXTENSION}
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void openFile(file);
            e.target.value = '';
          }}
        />

        <Or label={t('maps.or')} />

        <div className="space-y-1">
          <FieldLabel htmlFor="old-code" className="text-muted-foreground">
            {t('maps.old_code')}
          </FieldLabel>
          <Input
            id="old-code"
            placeholder={t('maps.old_code_placeholder')}
            className="truncate text-xs"
            value={code}
            aria-invalid={error === 'import_error'}
            onChange={(e) => void readCode(e.target.value)}
          />
        </div>

        {error && <p className="text-xs text-destructive">{t(error)}</p>}
        {pending && (
          <div className="space-y-2">
            <p className="text-xs">
              {t('import_found', { markers: pending.board.markers.length, drawings: pending.board.drawings.length })}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => apply((p) => board.createMap(p.title, p.board))}>
                {t('maps.as_new')}
              </Button>
              <Button size="sm" variant="outline" onClick={() => apply((p) => board.append(p.board))}>
                {t('maps.append')}
              </Button>
              <Button size="sm" variant="ghost" onClick={reset}>
                {t('cancel')}
              </Button>
            </div>
          </div>
        )}
        {done > 0 && !pending && (
          <span key={done} className="animate-flash text-xs text-muted-foreground">
            {t('maps.imported')}
          </span>
        )}
        {busy && <Loader label={t(busy)} />}
      </DialogFrame>
    </Dialog>
  );
}

export { MapsDialog };
