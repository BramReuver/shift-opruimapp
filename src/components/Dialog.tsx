import { useEffect, useRef, type ReactNode } from 'react';

/** Toegankelijke modale dialoog op basis van het native <dialog>-element (focus trap + Esc). */
export function Dialog({ open, onClose, title, children, wide = false }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className={`dialog${wide ? ' dialog--wide' : ''}`} onClose={onClose} onCancel={onClose} aria-labelledby="dialog-title">
      {open && (
        <div className="dialog__inner">
          <div className="dialog__head">
            <h2 id="dialog-title">{title}</h2>
            <button className="dialog__x" onClick={onClose} aria-label="Sluiten">
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 3l12 12M15 3L3 15" stroke="currentColor" strokeWidth="2.2" /></svg>
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
