import { useEffect, useState } from 'react';
import { loadImage, loadThumbnail } from '@/app/cloud/images';

/** Адрес скриншота из браузера или с сервера: `undefined`, пока читается, `null`, если его там нет. */
export function useImageUrl(id: string, thumbnail = false) {
  const [url, setUrl] = useState<string | null>();

  useEffect(() => {
    let cancelled = false;
    let created: string | undefined;
    (thumbnail ? loadThumbnail : loadImage)(id).then(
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
  }, [id, thumbnail]);

  return url;
}
