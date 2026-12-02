import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Maximize2, Minimize2 } from 'lucide-react';

/**
 * Full-screen image viewer. Opens at the image's ORIGINAL resolution (1 image pixel = 1 CSS pixel,
 * scrollable when larger than the screen). The toolbar toggles "Fit to screen".
 */
export default function ImageLightbox({ src, alt = '', onClose }) {
  const [fit, setFit] = useState(false);
  const [dims, setDims] = useState(null);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Image viewer" className="fixed inset-0 z-[60] bg-black/92">
      <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-3 bg-gradient-to-b from-black/70 to-transparent px-4 py-3 text-white">
        <span className="rounded-full bg-white/10 px-3 py-1 text-xs backdrop-blur">
          {dims ? `${dims.w} × ${dims.h} px` : 'Loading…'}
          <span className="opacity-60"> · {fit ? 'fit to screen' : 'original size'}</span>
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFit((f) => !f)}
            className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-2 text-xs font-semibold backdrop-blur hover:bg-white/25"
          >
            {fit ? <Maximize2 size={15} /> : <Minimize2 size={15} />}
            {fit ? 'Original size' : 'Fit to screen'}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close image"
            className="grid size-9 place-items-center rounded-full bg-white/15 backdrop-blur hover:bg-white/25"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Clicking the dark area (not the image) closes the viewer. */}
      <div className="flex size-full overflow-auto" onClick={(e) => e.target === e.currentTarget && onClose()}>
        <img
          src={src}
          alt={alt}
          onLoad={(e) => setDims({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          onClick={(e) => e.stopPropagation()}
          draggable={false}
          style={fit ? { maxWidth: '100vw', maxHeight: '100dvh' } : { maxWidth: 'none', maxHeight: 'none' }}
          className={`m-auto block shrink-0 ${fit ? 'object-contain' : ''}`}
        />
      </div>
    </div>,
    document.body,
  );
}
