import { useTranslation } from 'react-i18next';
import { FileText, Lock, LockOpen, Trash2, X } from 'lucide-react';
import type { UserMarker } from '@/types/map';
import { MARKER_TYPES, isMarkerType } from '@/map/markers';
import { Input } from '@/components/ui/input';
import { ButtonGroup } from '@/components/ui/button-group';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Tip } from '@/components/tip';
import { FrameBar } from '@/components/frame';
import { ColorSelect } from '@/components/map/color-select';
import { IconSelect } from '@/components/map/icon-select';

interface MarkerEditorProps {
  marker: UserMarker;
  onUpdate: (updates: Partial<Omit<UserMarker, 'id'>>) => void;
  onDelete: () => void;
  onOpenCard: () => void;
  onClose: () => void;
}

/** Вид маркера: цвет, значок, подпись и тип. Открывается правым щелчком. */
function MarkerEditor({ marker, onUpdate, onDelete, onOpenCard, onClose }: MarkerEditorProps) {
  const { t } = useTranslation();

  return (
    <div onContextMenu={(e) => e.preventDefault()}>
      <FrameBar title={t('marker')} onClose={onClose} />
      <div className="flex flex-col gap-1 p-1">
        <Button variant="outline" size="sm" className="w-full" onClick={onOpenCard}>
          <FileText />
          {t('card.open')}
        </Button>
        <Separator />
        <ColorSelect className="p-1" color={marker.color} setColor={(color) => onUpdate({ color })} />
        <Separator />
        <IconSelect className="p-1" icon={marker.icon} setIcon={(icon) => onUpdate({ icon })} />
        <Separator />
        <div className="relative">
          <Input
            placeholder={t('marker_placeholder')}
            value={marker.tooltip}
            onChange={(e) => onUpdate({ tooltip: e.target.value })}
            className="pr-8"
          />
          <Tip content={t('clear')}>
            <button
              className="absolute top-1/2 right-0 inline-flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center opacity-50 transition-opacity hover:opacity-100"
              type="button"
              aria-label={t('clear')}
              onClick={() => onUpdate({ tooltip: '' })}
            >
              <X className="h-4 w-4" />
            </button>
          </Tip>
        </div>
        <Separator />
        <ToggleGroup
          variant="outline"
          size="sm"
          spacing={0}
          className="grid w-full grid-cols-3"
          value={[String(marker.type)]}
          onValueChange={([value]) => {
            const type = Number(value);
            if (isMarkerType(type)) onUpdate({ type });
          }}
        >
          {MARKER_TYPES.map(({ type, langKey }) => (
            <ToggleGroupItem key={type} value={String(type)} className="px-1">
              {t(langKey)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Separator />
        <ButtonGroup className="grid w-full grid-cols-2">
          <Tip content={marker.draggable ? t('lock') : t('unlock')}>
            <Button
              className="group"
              variant="outline"
              size="sm"
              data-state={marker.draggable ? 'active' : 'inactive'}
              aria-label={marker.draggable ? t('lock') : t('unlock')}
              onClick={() => onUpdate({ draggable: !marker.draggable })}
            >
              {marker.draggable ? <LockOpen className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
            </Button>
          </Tip>
          <Tip content={t('delete')}>
            <Button variant="outline" size="sm" aria-label={t('delete')} onClick={onDelete}>
              <Trash2 />
            </Button>
          </Tip>
        </ButtonGroup>
      </div>
    </div>
  );
}

export { MarkerEditor };
