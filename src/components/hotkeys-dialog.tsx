import type { ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Dialog } from '@/components/ui/dialog';
import { DialogFrame } from '@/components/dialog-frame';
import { Kbd, KbdGroup } from '@/components/ui/kbd';
import { DRAW_TOOLS } from '@/components/map/draw-tools';

type Row = [label: string, keys: ReactNode[]];

/** Что сейчас можно: править свою карту, смотреть чужую или смотреть за автором, ничего не трогая. */
export type HotkeysMode = 'edit' | 'view' | 'stream';

interface HotkeysDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: HotkeysMode;
}

/** Только те клавиши и жесты, что сейчас работают. */
function HotkeysDialog({ open, onOpenChange, mode }: HotkeysDialogProps) {
  const { t } = useTranslation();
  const edit = mode === 'edit';
  const pasteMap: Row = [t('hotkeys.paste_map'), ['Ctrl', 'V']];
  const always: Row[] = [
    [t('hotkeys.theme'), ['D']],
    [t('hotkeys.help'), ['?']],
  ];
  const actions: Row[] = edit
    ? [
        [t('draw.undo'), ['Ctrl', 'Z']],
        [t('draw.redo'), ['Ctrl', 'Y']],
        pasteMap,
        [t('hotkeys.size'), ['[', ']']],
        [t('draw.pan'), ['Esc']],
        ...always,
      ]
    : [pasteMap, ...always];
  const zoom: Row = [t('hotkeys.zoom'), [t('hotkeys.keys.wheel')]];
  const openCard: Row = [t('hotkeys.open_card'), [t('hotkeys.keys.left')]];
  const mouse: Row[] = edit
    ? [
        zoom,
        [t('hotkeys.middle_pan'), [t('hotkeys.keys.middle')]],
        openCard,
        [t('hotkeys.edit_marker'), [t('hotkeys.keys.right')]],
      ]
    : mode === 'view'
      ? [zoom, openCard]
      : [];

  const sections: [string, Row[]][] = [
    [t('hotkeys.tools'), edit ? DRAW_TOOLS.map(({ labelKey, hotkey }): Row => [t(labelKey), [hotkey]]) : []],
    [t('hotkeys.actions'), actions],
    [t('hotkeys.mouse'), mouse],
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogFrame
        title={t('hotkeys.title')}
        description={<Trans i18nKey="hotkeys.reopen" components={{ kbd: <Kbd /> }} />}
        className="sm:max-w-2xl"
      >
        <div className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
          {sections
            .filter(([, rows]) => rows.length)
            .map(([title, rows]) => (
              <section key={title}>
                <h3 className="mb-3 border-b pb-1.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  {title}
                </h3>
                <ul className="flex flex-col gap-1.5">
                  {rows.map(([label, keys]) => (
                    <li key={label} className="flex items-center justify-between gap-3">
                      <span>{label}</span>
                      <KbdGroup className="shrink-0">
                        {keys.map((key, i) => (
                          <Kbd key={i}>{key}</Kbd>
                        ))}
                      </KbdGroup>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
        </div>
      </DialogFrame>
    </Dialog>
  );
}

export { HotkeysDialog };
