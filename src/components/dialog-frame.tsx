import type { ReactNode, RefObject } from 'react';
import { cn } from '@/lib/utils';
import { DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { FRAME_BAR, FRAME_TITLE, FrameClose } from '@/components/frame';

interface DialogFrameProps {
  title: ReactNode;
  /** Строка под заголовком, в теле окна. */
  description?: ReactNode;
  /** Ширина окна. */
  className?: string;
  /** Что получает фокус при открытии; по умолчанию первое, что может (крестик). */
  initialFocus?: RefObject<HTMLElement | null>;
  children?: ReactNode;
}

/** Рамка всех диалогов: строка заголовка, под ней тело, которое прокручивается, если не влезает. Внутри `Dialog`. */
function DialogFrame({ title, description, className, initialFocus, children }: DialogFrameProps) {
  return (
    <DialogContent
      showCloseButton={false}
      initialFocus={initialFocus}
      className={cn('flex max-h-[90svh] flex-col gap-0 p-0', className)}
    >
      <div className={FRAME_BAR}>
        <DialogTitle className={cn(FRAME_TITLE, 'leading-normal tracking-normal normal-case')}>{title}</DialogTitle>
        <DialogClose render={<FrameClose />} />
      </div>
      <ScrollArea className="max-h-[calc(90svh-37px)] min-h-0 flex-1 *:data-[slot=scroll-area-viewport]:max-h-[inherit]">
        <div className="flex flex-col gap-4 p-4">
          {description && <DialogDescription>{description}</DialogDescription>}
          {children}
        </div>
      </ScrollArea>
    </DialogContent>
  );
}

export { DialogFrame };
