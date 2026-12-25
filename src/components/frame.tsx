import type { ComponentProps, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

// Всё, что лежит поверх карты (панели, окна маркера, диалоги, плашки), — одна поверхность и одна строка заголовка.

/** Поверхность: рамка, фон, тень. */
const FRAME_SURFACE = 'border bg-popover/90 text-popover-foreground shadow-lg backdrop-blur';
/** Строка заголовка: заголовок, действия окна и крестик; под ней черта. */
const FRAME_BAR = 'flex shrink-0 items-center gap-1 border-b py-1 pr-1 pl-3';
const FRAME_TITLE = 'min-w-0 flex-1 truncate text-sm font-semibold';

/** Крестик строки заголовка, без фона. Он же служит кнопкой закрытия диалога. */
function FrameClose(props: Omit<ComponentProps<typeof Button>, 'aria-label'>) {
  const { t } = useTranslation();
  return (
    <Button variant="ghost" size="icon-xs" className="text-muted-foreground" aria-label={t('close')} {...props}>
      <X />
    </Button>
  );
}

interface FrameBarProps {
  title: ReactNode;
  /** Между заголовком и крестиком. */
  actions?: ReactNode;
  onClose: () => void;
}

function FrameBar({ title, actions, onClose }: FrameBarProps) {
  return (
    <header className={FRAME_BAR}>
      <div className={FRAME_TITLE}>{title}</div>
      {actions}
      <FrameClose onClick={onClose} />
    </header>
  );
}

/** Плавающая панель без заголовка: для тулбара и плашек. */
function Frame({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn(FRAME_SURFACE, className)} {...props} />;
}

export { FRAME_BAR, FRAME_TITLE, Frame, FrameBar, FrameClose };
