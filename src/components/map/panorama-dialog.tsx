import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2 } from 'lucide-react';
import type { PanoramaNode } from '@/types/map';
import { nodeName } from '@/lib/map/names';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';

// Просмотрщик нужен только при открытии панорамы.
const ReactPannellum = lazy(() => import('react-pannellum'));

interface PanoramaDialogProps {
  panorama: PanoramaNode | undefined;
  onClose: () => void;
}

function PanoramaDialog({ panorama, onClose }: PanoramaDialogProps) {
  const { t } = useTranslation();

  return (
    <Dialog open={!!panorama} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="block h-svh max-w-full overflow-hidden p-0 sm:h-[calc(100svh-6rem)] sm:max-w-[calc(100%-6rem)]">
        <DialogTitle className="sr-only">{t('panorams')}</DialogTitle>
        <DialogDescription className="sr-only">{panorama && nodeName(t, 'panorama', panorama.id)}</DialogDescription>
        {panorama && <PanoramaViewer key={panorama.id} image={panorama.image} />}
      </DialogContent>
    </Dialog>
  );
}

function PanoramaViewer({ image }: { image: string }) {
  const [loading, setLoading] = useState(true);

  return (
    <div className="relative flex h-full w-full items-center justify-center bg-background">
      {loading && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-background">
          <Loader2 className="h-10 w-10 animate-spin text-foreground" />
        </div>
      )}
      <Suspense>
        <ReactPannellum
          id="pannellum"
          sceneId="pannellumScene"
          imageSource={`${import.meta.env.BASE_URL}360/${image}`}
          onPanoramaLoaded={() => setLoading(false)}
          config={{ autoLoad: true, showFullscreenCtrl: true }}
          style={{ width: '100%', height: '100%' }}
        />
      </Suspense>
    </div>
  );
}

export { PanoramaDialog };
