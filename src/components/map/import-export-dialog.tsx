import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Board } from '@/types/map';
import { isEmptyBoard } from '@/lib/map/board';
import { decodeShareCode, encodeShareCode } from '@/lib/map/share-code';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

interface ImportExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  board: Board;
  onReplace: (board: Board) => void;
  onAppend: (board: Board) => void;
}

function ImportExportDialog({ open, onOpenChange, board, onReplace, onAppend }: ImportExportDialogProps) {
  const { t } = useTranslation();
  const [importCode, setImportCode] = useState('');
  const [importError, setImportError] = useState(false);
  /** Разобранный код, который ждёт выбора: заменить карту или добавить к ней. */
  const [pending, setPending] = useState<Board | null>(null);
  const [importCount, setImportCount] = useState(0);
  const [copyCount, setCopyCount] = useState(0);
  const [exportCode, setExportCode] = useState('');

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void encodeShareCode(board).then((code) => {
      if (!cancelled) setExportCode(code);
    });
    return () => {
      cancelled = true;
    };
  }, [open, board]);

  const latestImport = useRef('');

  const finishImport = (apply: (board: Board) => void, imported: Board) => {
    apply(imported);
    setPending(null);
    setImportCode('');
    setImportCount((n) => n + 1);
  };

  const handleImport = async (value: string) => {
    latestImport.current = value;
    setImportCode(value);
    setImportError(false);
    setPending(null);
    if (!value.trim()) return;

    const imported = await decodeShareCode(value);
    // Пока шло декодирование, поле могли изменить — результат устарел.
    if (latestImport.current !== value) return;

    if (!imported) setImportError(true);
    // На пустой карте терять нечего — спрашивать не о чем.
    else if (isEmptyBoard(board)) finishImport(onReplace, imported);
    else setPending(imported);
  };

  const handleCopy = async (input: HTMLInputElement) => {
    input.select();
    try {
      await navigator.clipboard.writeText(exportCode);
      setCopyCount((n) => n + 1);
    } catch {
      // Буфер обмена недоступен — текст остаётся выделенным для ручного копирования.
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Невыбранный код при закрытии отбрасывается.
        if (!next) void handleImport('');
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('import_export')}</DialogTitle>
          <DialogDescription className="sr-only">{t('import_export')}</DialogDescription>
        </DialogHeader>
        <div className="space-y-1">
          <div className="flex flex-row items-end justify-between">
            <FieldLabel htmlFor="import-code" className="text-muted-foreground">
              {t('import')}
            </FieldLabel>
            {importError ? (
              <span className="text-xs text-destructive">{t('import_error')}</span>
            ) : (
              importCount > 0 && <FlashMessage key={importCount} text={t('import_alert')} />
            )}
          </div>
          <Input
            id="import-code"
            placeholder={t('import_placeholder')}
            className="truncate text-xs"
            value={importCode}
            aria-invalid={importError}
            onChange={(e) => void handleImport(e.target.value)}
          />
          {pending && (
            <div className="space-y-2 pt-2">
              <p className="text-xs">
                {t('import_found', { markers: pending.markers.length, drawings: pending.drawings.length })}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => finishImport(onAppend, pending)}>
                  {t('import_append')}
                </Button>
                <Button size="sm" variant="destructive" onClick={() => finishImport(onReplace, pending)}>
                  {t('import_replace')}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => void handleImport('')}>
                  {t('cancel')}
                </Button>
              </div>
            </div>
          )}
        </div>
        <div className="space-y-1">
          <div className="flex flex-row items-end justify-between">
            <FieldLabel htmlFor="export-code" className="text-muted-foreground">
              {t('export')}
            </FieldLabel>
            {copyCount > 0 && <FlashMessage key={copyCount} text={t('export_alert')} />}
          </div>
          <Input
            id="export-code"
            readOnly
            value={exportCode}
            className="cursor-pointer truncate text-xs"
            onClick={(e) => void handleCopy(e.currentTarget)}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function FlashMessage({ text }: { text: string }) {
  return <span className="animate-flash text-xs text-muted-foreground">{text}</span>;
}

export { ImportExportDialog };
