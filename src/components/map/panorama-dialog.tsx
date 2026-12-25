import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { PanoramaNode } from '@/types/map';
import { nodeName } from '@/map/names';
import { cn } from '@/lib/utils';
import { Dialog, DialogClose, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { FRAME_BAR, FRAME_TITLE, FrameClose } from '@/components/frame';
import { Loader } from '@/components/loader';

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
      <DialogContent
        showCloseButton={false}
        className="flex h-svh max-w-full flex-col gap-0 overflow-hidden p-0 sm:h-[calc(100svh-6rem)] sm:max-w-[calc(100%-6rem)]"
      >
        <div className={FRAME_BAR}>
          <DialogTitle className={cn(FRAME_TITLE, 'leading-normal tracking-normal normal-case')}>
            {panorama && nodeName(t, 'panorama', panorama.id)}
          </DialogTitle>
          <DialogClose render={<FrameClose />} />
        </div>
        {panorama && <PanoramaViewer key={panorama.id} image={panorama.image} />}
      </DialogContent>
    </Dialog>
  );
}

function PanoramaViewer({ image }: { image: string }) {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);

  return (
    <div className="relative flex min-h-0 w-full flex-1 items-center justify-center bg-background">
      {loading && <Loader label={t('loading.panorama')} />}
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
