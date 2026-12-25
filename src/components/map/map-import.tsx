import { useTranslation } from 'react-i18next';
import type { useMapImport } from '@/hooks/use-map-import';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Frame } from '@/components/frame';
import { Loader } from '@/components/loader';

/** Что видно, пока чужая карта читается и ждёт решения. */
function MapImport({ importer }: { importer: ReturnType<typeof useMapImport> }) {
  const { t } = useTranslation();

  return (
    <>
      {importer.reading && <Loader label={t('loading.file')} />}
      {importer.failed && (
        // Поверх диалогов: неподходящий файл могут бросить и на открытое окно.
        <Frame role="alert" className="fixed top-14 left-1/2 z-60 -translate-x-1/2 px-3 py-1 text-xs text-destructive">
          {t('maps.file_error')}
        </Frame>
      )}
      <ConfirmDialog
        open={!!importer.pending}
        text={t('maps.replace_text')}
        confirmLabel={t('maps.replace')}
        onConfirm={importer.replace}
        onCancel={importer.cancel}
      >
        <Button variant="outline" onClick={importer.asNew}>
          {t('maps.as_new')}
        </Button>
        <Button variant="outline" onClick={importer.append}>
          {t('maps.append')}
        </Button>
      </ConfirmDialog>
    </>
  );
}

export { MapImport };
