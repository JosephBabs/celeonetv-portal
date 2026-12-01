import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Swipeable photos inside a post: slide (touch / trackpad) or arrows, dots
 * and a counter. Tapping a photo calls onOpen(index) for the fullscreen view.
 */
export function PhotoCarousel({ images, onOpen }: { images: string[]; onOpen: (index: number) => void }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  const goTo = (i: number) => {
    const el = track.current;
    if (!el) return;
    const next = Math.max(0, Math.min(images.length - 1, i));
    el.scrollTo({ left: next * el.clientWidth, behavior: 'smooth' });
  };

  return (
    <div className="group relative overflow-hidden rounded-xl bg-night">
      <div
        ref={track}
        onScroll={(e) => {
          const el = e.currentTarget;
          setIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
        }}
        className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {images.map((src, i) => (
          <button
            key={`${src}-${i}`}
            type="button"
            onClick={() => onOpen(i)}
            className="relative aspect-[4/5] w-full shrink-0 snap-center sm:aspect-square"
            aria-label={`Photo ${i + 1} sur ${images.length}, ouvrir en plein écran`}
          >
            <img src={src} alt="" loading={i === 0 ? 'eager' : 'lazy'} draggable={false} className="h-full w-full select-none object-cover" />
          </button>
        ))}
      </div>

      <span className="pointer-events-none absolute right-2.5 top-2.5 rounded-full bg-black/55 px-2.5 py-0.5 text-[12px] font-bold text-white">{index + 1} / {images.length}</span>

      {index > 0 && (
        <button type="button" onClick={() => goTo(index - 1)} className="absolute left-2 top-1/2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-ink shadow opacity-0 transition group-hover:opacity-100 sm:flex" aria-label="Photo précédente">
          <ChevronLeft size={20} />
        </button>
      )}
      {index < images.length - 1 && (
        <button type="button" onClick={() => goTo(index + 1)} className="absolute right-2 top-1/2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-ink shadow opacity-0 transition group-hover:opacity-100 sm:flex" aria-label="Photo suivante">
          <ChevronRight size={20} />
        </button>
      )}

      <div className="pointer-events-none absolute inset-x-0 bottom-2.5 flex justify-center gap-1.5">
        {images.slice(0, 10).map((_, i) => (
          <span key={i} className={cn('h-1.5 rounded-full transition-all', i === index ? 'w-4 bg-white' : 'w-1.5 bg-white/55')} />
        ))}
      </div>
    </div>
  );
}
