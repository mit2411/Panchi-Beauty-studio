import { useEffect } from 'react';

function isEditableOrAllowedTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable) {
    return true;
  }
  return Boolean(target.closest('input, textarea, select, [contenteditable="true"], [data-allow-copy]'));
}

/**
 * Adds lightweight client-side deterrents against casual copying of studio photos
 * and viewing page source shortcuts while keeping form inputs, Booking IDs, and
 * normal customer interactions fully usable.
 */
export function ContentProtection() {
  useEffect(() => {
    const handleContextMenu = (event: MouseEvent) => {
      if (isEditableOrAllowedTarget(event.target)) return;
      event.preventDefault();
    };

    const handleDragStart = (event: DragEvent) => {
      if (event.target instanceof HTMLImageElement) {
        event.preventDefault();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const ctrlOrMeta = event.ctrlKey || event.metaKey;

      // Block DevTools / view-source / save-page shortcuts
      const isViewSource = ctrlOrMeta && (key === 'u' || key === 's');
      const isDevToolsShortcut =
        event.key === 'F12' ||
        (ctrlOrMeta && event.shiftKey && (key === 'i' || key === 'j' || key === 'c'));

      if (isViewSource || isDevToolsShortcut) {
        event.preventDefault();
      }
    };

    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('dragstart', handleDragStart);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('dragstart', handleDragStart);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return null;
}
