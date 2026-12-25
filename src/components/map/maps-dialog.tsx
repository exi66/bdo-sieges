import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileUp, Trash2 } from 'lucide-react';
import type { useBoard } from '@/hooks/use-board';
import type { useMapImport } from '@/hooks/use-map-import';
import { loadImage } from '@/app/image-store';
import { MAP_FILE_EXTENSION, MAX_MAP_TITLE_LENGTH, packMap } from '@/map/map-file';
import { decodeShareCode } from '@/map/share-code';
import { ConfirmDialog } from '@/components/confirm-dialog';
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
  importer: ReturnType<typeof useMapImport>;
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

function MapsDialog({ open, onOpenChange, board, importer }: MapsDialogProps) {
  const { t } = useTranslation();
  const [code, setCode] = useState('');
  const [error, setError] = useState<'maps.save_error' | 'import_error' | null>(null);
  /** Файл несут над зоной окна. */
  const [over, setOver] = useState(false);
  const [saving, setSaving] = useState(false);
  /** Карта, про удаление которой спрашиваем; имя остаётся, пока окно закрывается. */
  const [deleting, setDeleting] = useState({ open: false, id: '', name: '' });
  const fileInput = useRef<HTMLInputElement>(null);
  const latestCode = useRef('');

  const name = (title: string) => title || t('maps.untitled');

  const reset = () => {
    latestCode.current = '';
    setCode('');
    setError(null);
  };

  const saveFile = async () => {
    setError(null);
    setSaving(true);
    try {
      const bytes = await packMap(board, board.title, loadImage);
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([bytes], { type: 'application/zip' }));
      link.download = (board.title.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'map') + MAP_FILE_EXTENSION;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch {
      setError('maps.save_error');
    } finally {
      setSaving(false);
    }
  };

  const readCode = async (value: string) => {
    reset();
    latestCode.current = value;
    setCode(value);
    if (!value.trim()) return;
    const decoded = await decodeShareCode(value);
    // Пока шло декодирование, поле могли изменить — результат устарел.
    if (latestCode.current !== value) return;
    if (!decoded) return setError('import_error');
    reset();
    importer.receive({ board: decoded });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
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
                  onClick={() => setDeleting({ open: true, id: map.id, name: label })}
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
          // Сам файл берёт MapDrop, как и брошенный на карту; здесь только подсветка.
          onDragOver={() => setOver(true)}
          onDragLeave={() => setOver(false)}
          onDrop={() => setOver(false)}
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
            if (file) void importer.openFile(file);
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
        {saving && <Loader label={t('loading.save')} />}
        <ConfirmDialog
          open={deleting.open}
          text={t('maps.delete_confirm', { name: deleting.name })}
          confirmLabel={t('delete')}
          onConfirm={() => {
            board.deleteMap(deleting.id);
            setDeleting((d) => ({ ...d, open: false }));
          }}
          onCancel={() => setDeleting((d) => ({ ...d, open: false }))}
        />
      </DialogFrame>
    </Dialog>
  );
}

export { MapsDialog };
