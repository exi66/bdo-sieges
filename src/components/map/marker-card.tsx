import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Markdown from 'react-markdown';
import remarkBreaks from 'remark-breaks';
import remarkGfm from 'remark-gfm';
import { Eye, ImagePlus, Pencil, X } from 'lucide-react';
import type { UserMarker } from '@/types/map';
import { saveImage } from '@/app/image-store';
import { createId } from '@/map/id';
import { compressImage } from '@/map/images';
import { MAX_BODY_LENGTH, MAX_IMAGES, MAX_TITLE_LENGTH, hasCard } from '@/map/markers';
import { useImageUrl } from '@/hooks/use-image-url';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { Tip } from '@/components/tip';
import { FrameBar } from '@/components/frame';

interface MarkerCardProps {
  marker: UserMarker;
  readOnly: boolean;
  onUpdate: (updates: { title?: string; body?: string; images?: string[] }) => void;
  onAddImages: (ids: string[]) => void;
  onClose: () => void;
  /** Смотрим за автором: картинку во весь экран открывает он; закрыв её сами, выходим из слежки. */
  stream?: { image: string | null; stop: () => void };
  onZoom: (image: string | null) => void;
}

const imageFiles = (data: DataTransfer | null) =>
  [...(data?.files ?? [])].filter((file) => file.type.startsWith('image/'));

/** Карточка маркера: заголовок, текст и скриншоты. */
function MarkerCard({ marker, readOnly, onUpdate, onAddImages, onClose, stream, onZoom }: MarkerCardProps) {
  const { t } = useTranslation();
  // Пустую карточку открывают, чтобы заполнить.
  const [editingWanted, setEditing] = useState(() => !hasCard(marker));
  const editing = editingWanted && !readOnly;
  const [opened, setZoomed] = useState<string | null>(null);
  const zoomed = stream ? stream.image : opened;
  // Открытое во весь экран видят те, кто следит за нами.
  useEffect(() => {
    onZoom(opened);
    return () => onZoom(null);
  }, [opened, onZoom]);
  const [imageError, setImageError] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const images = marker.images ?? [];
  const free = MAX_IMAGES - images.length;

  const addFiles = async (files: File[]) => {
    setImageError(false);
    for (const file of files.slice(0, free)) {
      try {
        const id = createId();
        await saveImage(id, await compressImage(file));
        onAddImages([id]);
      } catch {
        setImageError(true);
      }
    }
  };

  const onPaste = useEffectEvent((e: ClipboardEvent) => {
    const files = imageFiles(e.clipboardData);
    if (!editing || !files.length) return;
    e.preventDefault();
    void addFiles(files);
  });
  useEffect(() => {
    const paste = (e: ClipboardEvent) => onPaste(e);
    window.addEventListener('paste', paste);
    return () => window.removeEventListener('paste', paste);
  }, []);

  const toggleLabel = editing ? t('card.view') : t('card.edit');

  return (
    <div
      className="flex max-h-[min(30rem,60svh)] flex-col"
      onDragOver={(e) => editing && e.preventDefault()}
      onDrop={(e) => {
        if (!editing) return;
        e.preventDefault();
        void addFiles(imageFiles(e.dataTransfer));
      }}
    >
      <FrameBar
        title={
          editing ? (
            <Input
              aria-label={t('card.title')}
              placeholder={t('card.title')}
              value={marker.title ?? ''}
              maxLength={MAX_TITLE_LENGTH}
              onChange={(e) => onUpdate({ title: e.target.value })}
            />
          ) : (
            <h2 className="wrap-anywhere whitespace-normal">{marker.title}</h2>
          )
        }
        actions={
          !readOnly && (
            <Tip content={toggleLabel}>
              <Button variant="ghost" size="icon-xs" aria-label={toggleLabel} onClick={() => setEditing(!editing)}>
                {editing ? <Eye /> : <Pencil />}
              </Button>
            </Tip>
          )
        }
        onClose={onClose}
      />

      <div className="flex min-h-0 flex-col gap-2 p-3">
        {editing ? (
          <textarea
            aria-label={t('card.body')}
            placeholder={t('card.body')}
            value={marker.body ?? ''}
            maxLength={MAX_BODY_LENGTH}
            onChange={(e) => onUpdate({ body: e.target.value })}
            className="field-sizing-content max-h-48 min-h-24 w-full shrink-0 resize-none border bg-transparent p-2 outline-none focus-visible:border-ring"
          />
        ) : marker.body ? (
          <div className="markdown min-h-0 overflow-y-auto">
            <Markdown
              remarkPlugins={[remarkGfm, remarkBreaks]}
              // Внешние картинки в чужом файле выдали бы, кто и когда его открыл.
              disallowedElements={['img']}
              components={{ a: ({ node: _, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" /> }}
            >
              {marker.body}
            </Markdown>
          </div>
        ) : (
          !images.length && <p className="text-muted-foreground">{t('card.empty')}</p>
        )}

        {(images.length > 0 || editing) && (
          <div className="flex shrink-0 flex-wrap gap-2">
            {images.map((id, i) => (
              <CardImage
                key={id}
                id={id}
                label={t('card.screenshot', { n: i + 1 })}
                onOpen={() => setZoomed(id)}
                onRemove={editing ? () => onUpdate({ images: images.filter((other) => other !== id) }) : undefined}
              />
            ))}
            {editing && free > 0 && (
              <Tip content={t('card.image_hint')}>
                <button
                  type="button"
                  aria-label={t('card.add_image')}
                  className="flex size-15 cursor-pointer flex-col items-center justify-center border border-dashed text-muted-foreground hover:text-foreground"
                  onClick={() => fileInput.current?.click()}
                >
                  <ImagePlus className="size-4" />
                  <span className="text-xs">
                    {images.length}/{MAX_IMAGES}
                  </span>
                </button>
              </Tip>
            )}
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => {
                void addFiles([...(e.target.files ?? [])]);
                e.target.value = '';
              }}
            />
          </div>
        )}
        {imageError && <p className="text-xs text-destructive">{t('card.image_error')}</p>}
      </div>

      <Dialog open={zoomed !== null} onOpenChange={(open) => !open && (stream ? stream.stop() : setZoomed(null))}>
        <DialogContent showCloseButton={false} className="w-fit max-w-[95vw] p-2 sm:max-w-[95vw]">
          {/* Над подложкой, а не на картинке: на скриншоте его не разглядеть. */}
          <DialogClose
            aria-label={t('close')}
            render={<Button variant="secondary" size="icon" className="absolute -top-11 right-0 shadow-md" />}
          >
            <X />
          </DialogClose>
          <DialogTitle className="sr-only">{marker.title || t('card.open')}</DialogTitle>
          {zoomed && <FullImage id={zoomed} label={marker.title || t('card.open')} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

interface CardImageProps {
  id: string;
  label: string;
  onOpen: () => void;
  onRemove?: () => void;
}

function CardImage({ id, label, onOpen, onRemove }: CardImageProps) {
  const { t } = useTranslation();
  const url = useImageUrl(id, true);

  return (
    <div className="relative size-15 border transition-colors has-[>button:first-child:hover]:border-foreground">
      {url === null ? (
        <p className="p-1 text-xs text-muted-foreground">{t('card.missing_image')}</p>
      ) : (
        <button type="button" className="block size-full cursor-zoom-in" aria-label={label} onClick={onOpen}>
          {url && <img src={url} alt={label} className="size-full object-cover transition-opacity hover:opacity-70" />}
        </button>
      )}
      {onRemove && (
        <Button
          variant="secondary"
          size="icon-xs"
          className="absolute -top-1.5 -right-1.5"
          aria-label={t('card.remove_image')}
          onClick={onRemove}
        >
          <X />
        </Button>
      )}
    </div>
  );
}

function FullImage({ id, label }: { id: string; label: string }) {
  const { t } = useTranslation();
  // Чужая картинка сначала качается с сервера: окно не должно быть пустым.
  const url = useImageUrl(id);
  if (url) return <img src={url} alt={label} className="max-h-[80svh] max-w-full object-contain" />;

  return (
    <div className="flex h-40 w-64 items-center justify-center text-muted-foreground">
      {url === null ? t('card.missing_image') : <Spinner />}
    </div>
  );
}

export { MarkerCard };
