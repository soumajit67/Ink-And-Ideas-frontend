import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { RotateCcw, RotateCw, ZoomIn, ZoomOut, RefreshCw, X } from 'lucide-react';

const VIEW = 260; // preview size in CSS px
const OUT = 512; // exported avatar size in px

/**
 * Crop / adjust dialog for profile photos. Drag to reposition, slider to zoom, buttons to rotate.
 * Calls onCrop(File) with a square JPEG; no extra dependencies, everything is drawn on a <canvas>.
 */
export default function ImageCropper({ file, onCancel, onCrop, busy = false }) {
  const canvasRef = useRef(null);
  const drag = useRef(null);
  const [img, setImg] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [rot, setRot] = useState(0); // quarter turns, clockwise
  const [off, setOff] = useState({ x: 0, y: 0 });
  const [loadErr, setLoadErr] = useState('');

  // Decode the chosen file.
  useEffect(() => {
    let cancelled = false;
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => !cancelled && setImg(im);
    im.onerror = () => !cancelled && setLoadErr('This image could not be opened. Please choose a different file.');
    im.src = url;
    return () => {
      cancelled = true;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  // Keep the image covering the whole crop square.
  const clamp = useCallback(
    (o, z = zoom, r = rot) => {
      if (!img) return o;
      const swap = r % 2 === 1;
      const w = swap ? img.naturalHeight : img.naturalWidth;
      const h = swap ? img.naturalWidth : img.naturalHeight;
      const s = Math.max(VIEW / w, VIEW / h) * z;
      const mx = Math.max(0, (w * s - VIEW) / 2);
      const my = Math.max(0, (h * s - VIEW) / 2);
      return { x: Math.min(mx, Math.max(-mx, o.x)), y: Math.min(my, Math.max(-my, o.y)) };
    },
    [img, zoom, rot],
  );

  // Draw into any square canvas context of side `size` (preview or export).
  const paint = useCallback(
    (ctx, size) => {
      const k = size / VIEW;
      const swap = rot % 2 === 1;
      const w = swap ? img.naturalHeight : img.naturalWidth;
      const h = swap ? img.naturalWidth : img.naturalHeight;
      const s = Math.max(VIEW / w, VIEW / h) * zoom * k;
      const o = clamp(off);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, size, size);
      ctx.save();
      ctx.translate(size / 2 + o.x * k, size / 2 + o.y * k);
      ctx.rotate((rot * Math.PI) / 2);
      ctx.scale(s, s);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      ctx.restore();
    },
    [img, zoom, rot, off, clamp],
  );

  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !img) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = VIEW * dpr;
    c.height = VIEW * dpr;
    paint(c.getContext('2d'), VIEW * dpr);
  }, [img, paint]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !busy && onCancel();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [busy, onCancel]);

  const onDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, o: clamp(off) };
  };
  const onMove = (e) => {
    if (!drag.current) return;
    setOff(clamp({ x: drag.current.o.x + e.clientX - drag.current.x, y: drag.current.o.y + e.clientY - drag.current.y }));
  };
  const onUp = () => (drag.current = null);

  const changeZoom = (z) => {
    const nz = Math.min(3, Math.max(1, z));
    setZoom(nz);
    setOff((o) => clamp(o, nz, rot));
  };
  const rotate = (dir) => {
    const nr = (rot + dir + 4) % 4;
    setRot(nr);
    setOff(clamp({ x: 0, y: 0 }, zoom, nr));
  };
  const reset = () => {
    setZoom(1);
    setRot(0);
    setOff({ x: 0, y: 0 });
  };

  function save() {
    const c = document.createElement('canvas');
    c.width = c.height = OUT;
    paint(c.getContext('2d'), OUT);
    c.toBlob(
      (blob) => blob && onCrop(new File([blob], 'profile-photo.jpg', { type: 'image/jpeg' })),
      'image/jpeg',
      0.92,
    );
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={() => !busy && onCancel()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Crop profile photo"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[95dvh] w-full max-w-sm overflow-y-auto rounded-3xl border border-black/10 bg-[#f6f3ec] p-5 text-zinc-800 shadow-2xl dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-100"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl font-semibold">Adjust your photo</h2>
            <p className="mt-1 text-xs opacity-60">Drag to reposition, use the slider to zoom.</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Close"
            className="grid size-8 shrink-0 place-items-center rounded-full hover:bg-black/10 dark:hover:bg-white/10"
          >
            <X size={17} />
          </button>
        </div>

        <div
          className="relative mx-auto mt-4 touch-none select-none overflow-hidden rounded-2xl bg-zinc-300 dark:bg-zinc-800"
          style={{ width: VIEW, height: VIEW, maxWidth: '100%' }}
        >
          {loadErr ? (
            <p className="grid h-full place-items-center p-4 text-center text-sm text-red-600">{loadErr}</p>
          ) : (
            <>
              <canvas
                ref={canvasRef}
                style={{ width: VIEW, height: VIEW }}
                className="block cursor-grab active:cursor-grabbing"
                onPointerDown={onDown}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={onUp}
              />
              {/* Circular guide: this is how the photo shows up around the site. */}
              <div className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_999px_rgba(0,0,0,.5)] ring-2 ring-white/80" />
            </>
          )}
        </div>

        <div className="mt-5 flex items-center gap-3">
          <ZoomOut size={16} className="shrink-0 opacity-60" />
          <input
            type="range"
            min="1"
            max="3"
            step="0.01"
            value={zoom}
            onChange={(e) => changeZoom(Number(e.target.value))}
            aria-label="Zoom"
            className="h-1.5 w-full cursor-pointer accent-emerald-800"
          />
          <ZoomIn size={16} className="shrink-0 opacity-60" />
        </div>

        <div className="mt-3 flex items-center justify-center gap-2">
          {[
            [RotateCcw, 'Rotate left', () => rotate(-1)],
            [RotateCw, 'Rotate right', () => rotate(1)],
            [RefreshCw, 'Reset', reset],
          ].map(([Icon, label, fn]) => (
            <button
              key={label}
              type="button"
              onClick={fn}
              className="flex items-center gap-1.5 rounded-full border border-black/15 px-3 py-2 text-xs font-semibold hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
            >
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-full border border-black/15 px-5 py-2.5 text-sm font-semibold hover:bg-black/5 disabled:opacity-50 dark:border-white/15 dark:hover:bg-white/10"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={busy || !img}
            className="rounded-full bg-emerald-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            {busy ? 'Uploading…' : 'Save photo'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
