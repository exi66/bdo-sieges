import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileUp } from 'lucide-react';
import type { useMapImport } from '@/hooks/use-map-import';
import { MAP_FILE_EXTENSION } from '@/map/map-file';
import { decodeShareCode } from '@/map/share-code';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

/** Открыть чужую карту: файлом или кодом старой версии. Файл можно и бросить на карту или вставить (MapDrop). */
function ImportSection({ importer }: { importer: ReturnType<typeof useMapImport> }) {
  const { t } = useTranslation();
  const [code, setCode] = useState('');
  const [invalid, setInvalid] = useState(false);
  /** Поле для кода старой версии нужно редко: открывается по кнопке. */
  const [codeShown, setCodeShown] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const latestCode = useRef('');

  const readCode = async (value: string) => {
    setInvalid(false);
    latestCode.current = value;
    setCode(value);
    if (!value.trim()) return;
    const decoded = await decodeShareCode(value);
    // Пока шло декодирование, поле могли изменить — результат устарел.
    if (latestCode.current !== value) return;
    if (!decoded) return setInvalid(true);
    importer.receive({ board: decoded });
  };

  return (
    <>
      <div className="grid gap-2 sm:grid-cols-2">
        <Button variant="outline" size="sm" onClick={() => fileInput.current?.click()}>
          <FileUp /> {t('maps.open_file')}
        </Button>
        <Button variant="outline" size="sm" aria-expanded={codeShown} onClick={() => setCodeShown(!codeShown)}>
          {t('maps.old_code')}
        </Button>
      </div>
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
      {codeShown && (
        <Input
          autoFocus
          aria-label={t('maps.old_code')}
          placeholder={t('maps.old_code_placeholder')}
          className="truncate text-xs"
          value={code}
          aria-invalid={invalid}
          onChange={(e) => void readCode(e.target.value)}
        />
      )}
      {invalid && <p className="text-xs text-destructive">{t('import_error')}</p>}
    </>
  );
}

export { ImportSection };
