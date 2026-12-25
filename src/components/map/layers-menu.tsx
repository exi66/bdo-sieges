import { useTranslation } from 'react-i18next';
import { Layers } from 'lucide-react';
import { MAP_LAYERS, type LayerVisibility, type MapLayerId } from '@/hooks/use-layer-visibility';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tip } from '@/components/tip';

interface LayersMenuProps {
  visibility: LayerVisibility;
  onLayerToggle: (id: MapLayerId, visible: boolean) => void;
  /** Ставить и перетаскивать маркеры по узлам сетки. */
  snap: boolean;
  onSnapToggle: (snap: boolean) => void;
}

/** Кнопка панели: какие слои видны и липнут ли маркеры к сетке. */
function LayersMenu({ visibility, onLayerToggle, snap, onSnapToggle }: LayersMenuProps) {
  const { t } = useTranslation();

  return (
    <DropdownMenu>
      <Tip content={t('layers')} side="top">
        <DropdownMenuTrigger render={<Button size="icon-sm" variant="ghost" aria-label={t('layers')} />}>
          <Layers />
        </DropdownMenuTrigger>
      </Tip>
      <DropdownMenuContent side="top" align="center" sideOffset={8} className="w-max">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t('layers')}</DropdownMenuLabel>
          {MAP_LAYERS.map((layer) => (
            <DropdownMenuCheckboxItem
              key={layer.id}
              checked={visibility[layer.id]}
              onCheckedChange={(checked) => onLayerToggle(layer.id, checked)}
            >
              {t(layer.labelKey)}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem checked={snap} onCheckedChange={onSnapToggle}>
          {t('snap_to_grid')}
        </DropdownMenuCheckboxItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export { LayersMenu };
