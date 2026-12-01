import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Download, X } from 'lucide-react';

/**
 * Fullscreen image viewer (Facebook-style): one or many images, arrows,
 * keyboard (← → Esc), swipe on touch screens, image counter.
 */
export function ImageLightbox({ images, index, onClose }: { images: string[]; index: number; onClose: () => void }) {
  const [current, setCurrent] = useState(index);
  const touchX = useRef<number | null>(null);
  const many = images.length > 1;
  const go = (delta: number) => setCurrent((i) => (i + delta + images.length) % images.length);

  useEffect(() => { setCurrent(index); }, [index]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' && many) go(1);
      else if (e.key === 'ArrowLeft' && many) go(-1);
    };
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = overflow; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [many, onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[1500] flex items-center justify-center bg-black/95 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Image en plein écran"
      onClick={onClose}
      onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (touchX.current === null || !many) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        touchX.current = null;
      }}
    >
      <img
        src={images[current]}
        alt=""
        className="max-h-[92vh] max-w-[96vw] select-none object-contain"
        onClick={(e) => e.stopPropagation()}
        draggable={false}
      />
      <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3 text-white" onClick={(e) => e.stopPropagation()}>
        <span className="rounded-full bg-white/10 px-3 py-1 text-sm font-bold">{many ? `${current + 1} / ${images.length}` : ''}</span>
        <div className="flex gap-2">
          <a href={images[current]} target="_blank" rel="noreferrer" className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 hover:bg-white/20" aria-label="Ouvrir l'original"><Download size={18} /></a>
          <button onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 hover:bg-white/20" aria-label="Fermer"><X size={20} /></button>
        </div>
      </div>
      {many && (
        <>
          <button onClick={(e) => { e.stopPropagation(); go(-1); }} className="absolute left-3 top-1/2 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:flex" aria-label="Image précédente"><ChevronLeft size={26} /></button>
          <button onClick={(e) => { e.stopPropagation(); go(1); }} className="absolute right-3 top-1/2 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:flex" aria-label="Image suivante"><ChevronRight size={26} /></button>
          <div className="absolute inset-x-0 bottom-4 flex justify-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            {images.map((_, i) => (
              <button key={i} onClick={() => setCurrent(i)} className={`h-2 rounded-full transition-all ${i === current ? 'w-5 bg-white' : 'w-2 bg-white/40'}`} aria-label={`Image ${i + 1}`} />
            ))}
          </div>
        </>
      )}
    </div>,
    document.body,
  );
}
