import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Castle,
  ChevronUp,
  CloudDownload,
  Grid3x3,
  Hexagon,
  Layers,
  Magnet,
  SquareDashed,
  TowerControl,
} from 'lucide-react';
import { MAP_LAYERS, type LayerVisibility, type MapLayerId } from '@/hooks/use-layer-visibility';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Switch } from '@/components/ui/switch';
import { Tip } from '@/components/tip';

const LAYER_ICONS: Record<MapLayerId, ReactNode> = {
  nodes: <TowerControl />,
  nodeRegions: <Hexagon />,
  siegeNodes: <Castle />,
  siegeRegions: <SquareDashed />,
  buildGrid: <Grid3x3 />,
};

/** Строка меню с переключателем: значок, подпись и переключатель в своей колонке. */
function MenuSwitch({
  icon,
  label,
  checked,
  onChange,
}: {
  icon: ReactNode;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="grid cursor-pointer grid-cols-[14px_1fr_auto] items-center gap-2.5 p-2 text-xs transition-colors hover:bg-muted/60">
      <span className="inline-flex text-muted-foreground **:[svg]:size-3.5">{icon}</span>
      <span className="pr-4 whitespace-nowrap">{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

interface LayersMenuProps {
  visibility: LayerVisibility;
  onLayerToggle: (id: MapLayerId, visible: boolean) => void;
  /** Ставить и перетаскивать маркеры по узлам сетки. */
  snap: boolean;
  onSnapToggle: (snap: boolean) => void;
  /** Брать тайлы карты с GitHub Pages вместо своего сервера. */
  githubTiles: boolean;
  onGithubTilesToggle: (githubTiles: boolean) => void;
}

/** Кнопка панели: какие слои видны, липнут ли маркеры к сетке и откуда тайлы. */
function LayersMenu({
  visibility,
  onLayerToggle,
  snap,
  onSnapToggle,
  githubTiles,
  onGithubTilesToggle,
}: LayersMenuProps) {
  const { t } = useTranslation();

  return (
    <Popover>
      <Tip content={t('layers')} side="top">
        <PopoverTrigger render={<Button size="sm" variant="ghost" className="gap-0.5 px-2" aria-label={t('layers')} />}>
          <Layers />
          <ChevronUp className="size-3! opacity-60" />
        </PopoverTrigger>
      </Tip>
      <PopoverContent side="top" sideOffset={8} className="w-max gap-0 p-2">
        <div className="px-2 pt-1.5 pb-2 text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
          {t('layers')}
        </div>
        {MAP_LAYERS.map((layer) => (
          <MenuSwitch
            key={layer.id}
            icon={LAYER_ICONS[layer.id]}
            label={t(layer.labelKey)}
            checked={visibility[layer.id]}
            onChange={(visible) => onLayerToggle(layer.id, visible)}
          />
        ))}
        <div className="my-1.5 h-px bg-border" />
        <MenuSwitch icon={<Magnet />} label={t('snap_to_grid')} checked={snap} onChange={onSnapToggle} />
        <MenuSwitch
          icon={<CloudDownload />}
          label={t('github_tiles')}
          checked={githubTiles}
          onChange={onGithubTilesToggle}
        />
      </PopoverContent>
    </Popover>
  );
}

export { LayersMenu };
