import { lazy, Suspense, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FolderOpen, Moon, Sun } from 'lucide-react';
import { HotkeysDialog } from '@/components/hotkeys-dialog';
import { Loader } from '@/components/loader';
import { useTheme } from '@/components/theme-provider';
import { Tip } from '@/components/tip';
import { useHotkeys } from '@/hooks/use-hotkeys';
import { Button } from '@/components/ui/button';
import { SUPPORTED_LANGUAGES, setLanguage } from '@/lib/i18n';

// Leaflet, geoman и данные узлов грузятся отдельным чанком: шапка видна сразу.
const SiegeMap = lazy(async () => {
  // Geoman (только dev) добавляет map.pm лишь картам, созданным после его загрузки.
  if (import.meta.env.DEV) {
    await import('leaflet'); // geoman берёт Leaflet из глобальной L
    await import('@geoman-io/leaflet-geoman-free');
  }
  const { SiegeMap } = await import('@/components/map/siege-map');
  return { default: SiegeMap };
});

export default function App() {
  const { t, i18n } = useTranslation();
  const { theme, setTheme } = useTheme();
  const dark = theme === 'system' ? matchMedia('(prefers-color-scheme: dark)').matches : theme === 'dark';
  const themeLabel = dark ? t('theme.light') : t('theme.dark');

  const lang = i18n.resolvedLanguage ?? SUPPORTED_LANGUAGES[0];
  const nextLang = SUPPORTED_LANGUAGES[(SUPPORTED_LANGUAGES.indexOf(lang) + 1) % SUPPORTED_LANGUAGES.length];

  const [help, setHelp] = useState(false);
  const [isMapsOpen, setIsMapsOpen] = useState(false);
  useHotkeys((e) => {
    // «?» на латинской раскладке; на русской та же клавиша с Shift даёт запятую.
    if (e.ctrlKey || e.metaKey || !(e.key === '?' || (e.code === 'Slash' && e.shiftKey))) return false;
    setHelp(true);
    return true;
  });

  useEffect(() => {
    document.title = t('app.title');
  }, [t]);

  return (
    <div className="flex h-svh flex-col">
      <header className="flex items-center gap-4 border-b bg-card px-3 py-2">
        <h1 className="truncate font-medium">{t('app.title')}</h1>
        <div className="ml-auto flex items-center gap-1">
          <Button variant="outline" size="sm" onClick={() => setIsMapsOpen(true)}>
            <FolderOpen /> <span className="max-sm:sr-only">{t('maps.title')}</span>
          </Button>
          {SUPPORTED_LANGUAGES.length > 1 && (
            <Tip content={t('language.switch', { lang: nextLang.toUpperCase() })}>
              <Button variant="ghost" size="sm" onClick={() => setLanguage(nextLang)}>
                {lang.toUpperCase()}
              </Button>
            </Tip>
          )}
          <Tip content={themeLabel} keys={['D']}>
            <Button
              variant="ghost"
              size="icon"
              aria-label={themeLabel}
              onClick={() => setTheme(dark ? 'light' : 'dark')}
            >
              {dark ? <Sun /> : <Moon />}
            </Button>
          </Tip>
        </div>
      </header>
      <main className="relative min-h-0 flex-1">
        <Suspense fallback={<Loader label={t('loading.maps')} />}>
          <SiegeMap onHelp={() => setHelp(true)} isMapsOpen={isMapsOpen} onMapsOpenChange={setIsMapsOpen} />
        </Suspense>
      </main>
      <HotkeysDialog open={help} onOpenChange={setHelp} />
    </div>
  );
}
