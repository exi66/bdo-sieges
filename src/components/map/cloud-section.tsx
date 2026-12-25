import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Copy, FileDown, Link, TriangleAlert } from 'lucide-react';
import type { useBoard } from '@/hooks/use-board';
import type { useCloud } from '@/hooks/use-cloud';
import { MapList, type MapAction } from '@/components/map/map-list';
import { Tip } from '@/components/tip';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

interface SectionProps {
  title: string;
  /** Справа от названия: кто вошёл. */
  aside?: ReactNode;
  children: ReactNode;
}

/** Часть окна «Мои карты» под своим названием. */
function Section({ title, aside, children }: SectionProps) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <h3 className="mr-auto text-[11px] tracking-[0.14em] text-muted-foreground uppercase">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

interface CloudProps {
  board: ReturnType<typeof useBoard>;
  cloud: ReturnType<typeof useCloud>;
}

interface CloudSectionProps extends CloudProps {
  name: (title: string) => string;
  actions: MapAction[];
}

/** Вход и свои карты на сервере. */
function CloudSection({ board, cloud, name, actions }: CloudSectionProps) {
  const { t } = useTranslation();
  const { user } = cloud;

  if (!user) {
    return (
      <Section
        title={t('cloud.title')}
        aside={
          <Button variant="outline" size="xs" onClick={() => void cloud.signIn()}>
            {t('cloud.login')}
          </Button>
        }
      >
        {null}
      </Section>
    );
  }

  return (
    <Section
      title={t('cloud.title')}
      aside={
        <>
          <span className="truncate text-xs text-muted-foreground">{user.name}</span>
          <Button variant="outline" size="xs" onClick={() => void cloud.signOut()}>
            {t('cloud.logout')}
          </Button>
        </>
      }
    >
      {cloud.maps.length ? (
        <MapList
          items={cloud.maps.map((map) => ({
            id: map.id,
            name: name(map.id === board.mapId ? board.title : map.title),
            current: map.id === board.mapId,
          }))}
          onOpen={cloud.open}
          actions={actions}
          disabled={!!cloud.busy}
        />
      ) : (
        user.canCreate && <p className="text-xs text-muted-foreground">{t('cloud.empty')}</p>
      )}
      {!user.canCreate && (
        <Alert>
          <TriangleAlert />
          <AlertDescription>
            <p>{t('cloud.experimental')}</p>
            <ul className="mb-4 list-disc pl-4">
              {t('cloud.features')
                .split('\n')
                .map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
            </ul>
            <p>{t('cloud.no_access')}</p>
          </AlertDescription>
        </Alert>
      )}
    </Section>
  );
}

/** Галочка на кнопке ссылки после копирования, мс. */
const COPIED_FOR = 1500;

/** Ссылка на карту: видна всегда, а пока доступа по ней нет — неактивна. */
function MapLink({ link, enabled }: { link: string; enabled: boolean }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState<string | null>(null);
  const done = copied === link;

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(null), COPIED_FOR);
    return () => clearTimeout(timer);
  }, [copied]);

  const label = done ? t('cloud.copied') : t('cloud.copy_link');
  const copy = () =>
    void navigator.clipboard.writeText(link).then(
      () => setCopied(link),
      () => {},
    );

  return (
    <div className="flex items-center gap-2">
      {/* Буфер обмена может быть недоступен — тогда ссылку выделяют и копируют руками. */}
      <Input
        readOnly
        disabled={!enabled}
        aria-label={t('cloud.map_link')}
        value={link}
        className="min-w-0 flex-1 text-xs"
        onClick={(e) => {
          e.currentTarget.select();
          copy();
        }}
      />
      <Tip content={label}>
        <Button variant="outline" size="icon-sm" disabled={!enabled} aria-label={label} onClick={copy}>
          {done ? <Check /> : <Link />}
        </Button>
      </Tip>
    </div>
  );
}

interface MapActionsProps extends CloudProps {
  onCopy: (id: string) => void;
  onSaveFile: (id: string) => void;
}

/**
 * Что под названием открытой облачной карты: ссылка и, у своей, кому она видна. Чужой карты в списках нет, поэтому
 * копия и файл у неё здесь.
 */
function MapActions({ board, cloud, onCopy, onSaveFile }: MapActionsProps) {
  const { t } = useTranslation();
  const { mapId } = board;
  if (!board.cloud || !mapId) return null;
  const { visibility } = board.cloud;

  return (
    <>
      {!board.readOnly && (
        <div className="flex items-center gap-2">
          <FieldLabel className="mr-auto text-muted-foreground">{t('cloud.access')}</FieldLabel>
          <ToggleGroup
            variant="outline"
            size="sm"
            spacing={0}
            aria-label={t('cloud.access')}
            value={[visibility === 'private' ? 'private' : 'link']}
            onValueChange={([value]) => {
              if (value === 'private' || value === 'link') void cloud.setVisibility(value);
            }}
          >
            <ToggleGroupItem value="private">{t('cloud.private')}</ToggleGroupItem>
            <ToggleGroupItem value="link">{t('cloud.link')}</ToggleGroupItem>
          </ToggleGroup>
        </div>
      )}
      <MapLink link={cloud.link(mapId)} enabled={visibility !== 'private'} />
      {board.readOnly && (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" size="sm" disabled={!!cloud.busy} onClick={() => onCopy(mapId)}>
            <Copy /> {t('maps.copy')}
          </Button>
          <Button variant="outline" size="sm" onClick={() => onSaveFile(mapId)}>
            <FileDown /> {t('maps.save_file')}
          </Button>
        </div>
      )}
    </>
  );
}

export { CloudSection, MapActions, Section };
