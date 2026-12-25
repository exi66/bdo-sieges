import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tip } from '@/components/tip';

export interface MapAction {
  icon: LucideIcon;
  /** Подсказка на значке. */
  hint: string;
  /** Для чтения с экрана: с названием карты. */
  label: (name: string) => string;
  run: (id: string, name: string) => void;
}

interface MapListProps {
  items: { id: string; name: string; current: boolean }[];
  onOpen: (id: string) => void;
  /** Значки в строке каждой карты. */
  actions: MapAction[];
  disabled?: boolean;
}

/** Список карт: щелчок по названию открывает. */
function MapList({ items, onOpen, actions, disabled }: MapListProps) {
  return (
    // pb-px: нажатая кнопка сдвигается на пиксель, и без запаса появляется прокрутка.
    <ul className="flex max-h-40 flex-col gap-1 overflow-y-auto pb-px">
      {items.map((item) => (
        <li key={item.id} className="flex gap-1">
          <Button
            variant={item.current ? 'secondary' : 'ghost'}
            size="sm"
            className="min-w-0 flex-1 justify-start"
            aria-current={item.current}
            onClick={() => onOpen(item.id)}
          >
            <span className="truncate">{item.name}</span>
          </Button>
          {actions.map(({ icon: Icon, hint, label, run }) => (
            <Tip key={hint} content={hint}>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={label(item.name)}
                disabled={disabled}
                onClick={() => run(item.id, item.name)}
              >
                <Icon />
              </Button>
            </Tip>
          ))}
        </li>
      ))}
    </ul>
  );
}

export { MapList };
