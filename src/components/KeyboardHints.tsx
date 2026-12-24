import { useEffect, useRef, useState } from 'react';

const SHORTCUTS = [
  { key: 'Space', description: 'Play / pause' },
  { key: '← →', description: 'Seek 1 second' },
  { key: 'Shift + ← →', description: 'Seek 5 seconds' },
  { key: 'S', description: 'Split at playhead' },
  { key: 'Ctrl + Z', description: 'Undo' },
  { key: 'Ctrl + E', description: 'Export' },
];

/** Toolbar button that lists the keyboard shortcuts. Hidden on touch screens. */
export function KeyboardHints() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const onPress = (e: PointerEvent) => { if (!rootRef.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPress);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPress);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="editor-shortcuts">
      <button type="button" aria-expanded={open} aria-label="Keyboard shortcuts" title="Keyboard shortcuts" onClick={() => setOpen((v) => !v)}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <rect x="2" y="6" width="20" height="12" rx="2" />
          <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8" />
        </svg>
      </button>
      {open && (
        <dl>
          {SHORTCUTS.map(({ key, description }) => (
            <div key={key}>
              <dt><kbd>{key}</kbd></dt>
              <dd>{description}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
