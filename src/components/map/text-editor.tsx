import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { MapPoint } from '@/types/map';
import { MAX_TEXT_LENGTH, TEXT_SIZES, type Pixel } from '@/lib/map/drawings';
import { cn } from '@/lib/utils';

export interface TextDraft {
  at: MapPoint;
  screen: Pixel;
}

interface TextEditorProps {
  draft: TextDraft;
  color: number;
  size: number;
  onSubmit: (text: string) => void;
  onCancel: () => void;
}

/** Поле ввода на месте будущей подписи: Enter или уход из поля сохраняет, Esc отменяет. */
function TextEditor({ draft, color, size, onSubmit, onCancel }: TextEditorProps) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const submit = () => (text.trim() ? onSubmit(text.trim()) : onCancel());

  return (
    <input
      autoFocus
      aria-label={t('draw.text')}
      placeholder={t('draw.text_placeholder')}
      maxLength={MAX_TEXT_LENGTH}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={submit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') submit();
        if (e.key === 'Escape') onCancel();
      }}
      className={cn(
        'absolute z-20 w-56 -translate-x-1/2 -translate-y-1/2 border border-ring bg-black/60 px-2 py-1 text-center font-bold text-(--color) outline-none',
        `color-${color}`,
      )}
      style={{ left: draft.screen.x, top: draft.screen.y, fontSize: TEXT_SIZES[size] }}
    />
  );
}

export { TextEditor };
