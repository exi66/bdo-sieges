import { useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Dialog, DialogFooter } from '@/components/ui/dialog';
import { DialogFrame } from '@/components/dialog-frame';

interface ConfirmDialogProps {
  open: boolean;
  text: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** Ещё варианты, между отменой и подтверждением. */
  children?: ReactNode;
}

/** Единственное окно «вы уверены?»; фокус на отмене. */
function ConfirmDialog({ open, text, confirmLabel, onConfirm, onCancel, children }: ConfirmDialogProps) {
  const { t } = useTranslation();
  const cancel = useRef<HTMLButtonElement>(null);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogFrame title={t('confirm')} description={text} initialFocus={cancel} className="sm:max-w-xl">
        <DialogFooter>
          <Button ref={cancel} variant="ghost" onClick={onCancel}>
            {t('cancel')}
          </Button>
          {children}
          <Button onClick={onConfirm}>{confirmLabel}</Button>
        </DialogFooter>
      </DialogFrame>
    </Dialog>
  );
}

export { ConfirmDialog };
