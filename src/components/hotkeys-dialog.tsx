import type { ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Kbd, KbdGroup } from '@/components/ui/kbd';
import { DRAW_TOOLS } from '@/components/map/draw-tools';

type Row = [label: string, keys: ReactNode[]];

function HotkeysDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation();
  const sections: [string, Row[]][] = [
    [t('hotkeys.tools'), DRAW_TOOLS.map(({ labelKey, hotkey }) => [t(labelKey), [hotkey]])],
    [
      t('hotkeys.actions'),
      [
        [t('draw.undo'), ['Ctrl', 'Z']],
        [t('draw.redo'), ['Ctrl', 'Y']],
        [t('hotkeys.paste_map'), ['Ctrl', 'V']],
        [t('hotkeys.size'), ['[', ']']],
        [t('draw.pan'), ['Esc']],
        [t('hotkeys.theme'), ['D']],
        [t('hotkeys.help'), ['?']],
      ],
    ],
    [
      t('hotkeys.mouse'),
      [
        [t('hotkeys.zoom'), [t('hotkeys.keys.wheel')]],
        [t('hotkeys.middle_pan'), [t('hotkeys.keys.middle')]],
        [t('hotkeys.open_card'), [t('hotkeys.keys.left')]],
        [t('hotkeys.edit_marker'), [t('hotkeys.keys.right')]],
      ],
    ],
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t('hotkeys.title')}</DialogTitle>
          <DialogDescription>
            <Trans i18nKey="hotkeys.reopen" components={{ kbd: <Kbd /> }} />
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
          {sections.map(([title, rows]) => (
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
      </DialogContent>
    </Dialog>
  );
}

export { HotkeysDialog };
