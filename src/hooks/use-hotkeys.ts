import { useEffect, useEffectEvent } from 'react';

/** Клавиша, набранная в поле, меню или диалоге, — не горячая. */
const isBusy = (e: KeyboardEvent) =>
  e.defaultPrevented ||
  (e.target instanceof Element &&
    e.target.closest('input, textarea, [contenteditable="true"], [role="dialog"], [role="menu"]') !== null);

/** Горячие клавиши страницы. Обработчик возвращает true, если нажатие использовано. */
export function useHotkeys(handle: (e: KeyboardEvent) => boolean) {
  const onKeyDown = useEffectEvent((e: KeyboardEvent) => {
    if (!isBusy(e) && !e.altKey && handle(e)) e.preventDefault();
  });

  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKeyDown(e);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);
}
