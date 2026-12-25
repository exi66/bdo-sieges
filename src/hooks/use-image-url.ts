import { useEffect, useState } from 'react';
import { loadImage } from '@/lib/map/image-store';

/** Адрес скриншота из хранилища: `undefined`, пока читается, `null`, если его там нет. */
export function useImageUrl(id: string) {
  const [url, setUrl] = useState<string | null>();

  useEffect(() => {
    let cancelled = false;
    let created: string | undefined;
    loadImage(id).then(
      (blob) => {
        if (cancelled) return;
        created = blob && URL.createObjectURL(blob);
        setUrl(created ?? null);
      },
      () => !cancelled && setUrl(null),
    );
    return () => {
      cancelled = true;
      if (created) URL.revokeObjectURL(created);
    };
  }, [id]);

  return url;
}
