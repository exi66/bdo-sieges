import { cn } from '@/lib/utils';
import { Spinner } from '@/components/ui/spinner';
import { Frame } from '@/components/frame';

/** Единственный способ сказать «занят»: спиннер и что делается, посреди ближайшего позиционированного родителя. */
function Loader({ label, className }: { label: string; className?: string }) {
  return (
    <div className={cn('absolute inset-0 z-30 flex items-center justify-center bg-background/80', className)}>
      <Frame className="flex items-center gap-3 px-4 py-3 text-sm">
        <Spinner aria-hidden />
        <span role="status">{label}</span>
      </Frame>
    </div>
  );
}

export { Loader };
