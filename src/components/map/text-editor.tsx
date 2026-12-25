import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TextDraft } from '@/types/tools';
import { MAX_TEXT_LENGTH, TEXT_SIZES } from '@/map/drawings';
import { cn } from '@/lib/utils';

interface TextEditorProps {
  draft: TextDraft;
  color: number;
  size: number;
  onSubmit: (text: string) => void;
  /** Набираемое: его видят зрители карты. */
  onType: (text: string) => void;
  onCancel: () => void;
}

/** Поле ввода на месте будущей подписи: Enter или уход из поля сохраняет, Esc отменяет. */
function TextEditor({ draft, color, size, onSubmit, onType, onCancel }: TextEditorProps) {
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
      onChange={(e) => {
        setText(e.target.value);
        onType(e.target.value);
      }}
      onBlur={submit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') submit();
        if (e.key === 'Escape') onCancel();
      }}
      className={cn(
        'absolute z-20 w-56 -translate-x-1/2 -translate-y-1/2 border border-(--color) bg-popover/90 px-2 py-1 text-center font-mono text-popover-foreground shadow-lg backdrop-blur outline-none',
        `color-${color}`,
      )}
      style={{ left: draft.screen.x, top: draft.screen.y, fontSize: TEXT_SIZES[size] }}
    />
  );
}

export { TextEditor };
