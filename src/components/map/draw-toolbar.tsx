import { useTranslation } from 'react-i18next';
import { FolderOpen, Keyboard, Redo2, Trash2, Undo2 } from 'lucide-react';
import type { ReactNode } from 'react';
import type { MarkerType } from '@/types/map';
import { STROKE_WIDTHS, TEXT_SIZES } from '@/lib/map/drawings';
import { isMarkerType, MARKER_TYPES } from '@/lib/map/markers';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Tip } from '@/components/tip';
import { ColorSelect } from '@/components/map/color-select';
import { IconSelect } from '@/components/map/icon-select';
import { DRAW_TOOLS, type DrawTool } from '@/components/map/draw-tools';

export interface Stamp {
  type: MarkerType;
  color: number;
  icon: string;
  tooltip: string;
}

interface DrawToolbarProps {
  /** Кнопки карты рядом с инструментами: слои и т. п. */
  children: ReactNode;
  onOpenMaps: () => void;
  tool: DrawTool;
  onTool: (tool: DrawTool) => void;
  color: number;
  onColor: (color: number) => void;
  size: number;
  onSize: (size: number) => void;
  stamp: Stamp;
  onStamp: (stamp: Stamp) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  onHelp: () => void;
}

/** Кегль «Aa» на кнопках: настоящие размеры (до 32px) в кнопку не помещаются. */
const TEXT_PREVIEW = [10, 12, 14, 17, 20];

const PANEL = 'pointer-events-auto border bg-popover/90 p-1 text-popover-foreground shadow backdrop-blur';

function DrawToolbar(props: DrawToolbarProps) {
  const { t } = useTranslation();
  const { tool, color, size, stamp, onStamp } = props;
  const drawsShape = tool !== 'pan' && tool !== 'erase' && tool !== 'marker';
  const actions = [
    { icon: Undo2, label: t('draw.undo'), keys: ['Ctrl', 'Z'], disabled: !props.canUndo, run: props.onUndo },
    { icon: Redo2, label: t('draw.redo'), keys: ['Ctrl', 'Y'], disabled: !props.canRedo, run: props.onRedo },
    { icon: Trash2, label: t('clear_all'), keys: undefined, disabled: false, run: props.onClear },
  ];

  return (
    <>
      <div role="toolbar" aria-label={t('draw.title')} className={cn(PANEL, 'flex flex-wrap items-center gap-1')}>
        {DRAW_TOOLS.map(({ id, icon: Icon, labelKey, hotkey }) => (
          <Tip key={id} content={t(labelKey)} keys={[hotkey]} side="top">
            <Button
              size="icon-sm"
              variant={tool === id ? 'default' : 'ghost'}
              aria-pressed={tool === id}
              aria-label={t(labelKey)}
              onClick={() => props.onTool(id)}
            >
              <Icon />
            </Button>
          </Tip>
        ))}
        <div className="flex gap-1 border-l pl-1">
          {actions.map(({ icon: Icon, label, keys, disabled, run }) => (
            <Tip key={label} content={label} keys={keys} side="top">
              <Button size="icon-sm" variant="ghost" aria-label={label} disabled={disabled} onClick={run}>
                <Icon />
              </Button>
            </Tip>
          ))}
        </div>
        <div className="flex gap-1 border-l pl-1">
          {props.children}
          <Tip content={t('maps.title')} side="top">
            <Button size="icon-sm" variant="ghost" aria-label={t('maps.title')} onClick={props.onOpenMaps}>
              <FolderOpen />
            </Button>
          </Tip>
        </div>
        {/* На телефоне клавиатуры нет — кнопка ни к чему. */}
        <div className="flex border-l pl-1 max-sm:hidden pointer-coarse:hidden">
          <Tip content={t('hotkeys.title')} keys={['?']} side="top">
            <Button size="icon-sm" variant="ghost" aria-label={t('hotkeys.title')} onClick={props.onHelp}>
              <Keyboard />
            </Button>
          </Tip>
        </div>
      </div>

      {drawsShape && (
        <div className={cn(PANEL, 'flex max-w-full flex-wrap items-center gap-2 p-2')}>
          <ColorSelect color={color} setColor={props.onColor} className="w-68 max-w-full" />
          <div className="flex">
            {STROKE_WIDTHS.map((width, index) => {
              // Тот же выбор из пяти ступеней: у текста это кегль, у остальных — толщина линии.
              const isText = tool === 'text';
              const label = isText ? t('draw.text_size', { n: TEXT_SIZES[index] }) : t('draw.size', { n: index + 1 });
              return (
                <Tip key={width} content={label} side="top">
                  <Button
                    size="icon-sm"
                    variant={size === index ? 'secondary' : 'ghost'}
                    aria-pressed={size === index}
                    aria-label={label}
                    onClick={() => props.onSize(index)}
                  >
                    {isText ? (
                      <span className="tracking-normal normal-case" style={{ fontSize: TEXT_PREVIEW[index] }}>
                        Aa
                      </span>
                    ) : (
                      <span className="rounded-full bg-current" style={{ width: width + 2, height: width + 2 }} />
                    )}
                  </Button>
                </Tip>
              );
            })}
          </div>
        </div>
      )}

      {tool === 'marker' && (
        <div className={cn(PANEL, 'flex w-72 max-w-full flex-col gap-2 p-2')}>
          <ToggleGroup
            variant="outline"
            size="sm"
            spacing={0}
            className="grid w-full grid-cols-3"
            value={[String(stamp.type)]}
            onValueChange={([value]) => {
              const type = Number(value);
              if (isMarkerType(type)) onStamp({ ...stamp, type });
            }}
          >
            {MARKER_TYPES.map(({ type, langKey }) => (
              <ToggleGroupItem key={type} value={String(type)} className="px-1">
                {t(langKey)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <ColorSelect color={stamp.color} setColor={(next) => onStamp({ ...stamp, color: next })} />
          <IconSelect icon={stamp.icon} setIcon={(icon) => onStamp({ ...stamp, icon })} />
          <Input
            placeholder={t('marker_placeholder')}
            value={stamp.tooltip}
            onChange={(e) => onStamp({ ...stamp, tooltip: e.target.value })}
          />
        </div>
      )}
    </>
  );
}

export { DrawToolbar };
