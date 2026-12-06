import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { FAST_START_HLS_CONFIG, isHlsUrl, withHlsVariants } from '@/lib/videoSources';

/**
 * Vidéo de publication en lecture progressive.
 *
 * - Rien n'est téléchargé tant que la vidéo n'est pas proche de l'écran.
 * - Le flux HLS adaptatif est essayé en premier (démarrage rapide), puis le MP4.
 * - Une source en erreur passe automatiquement à la suivante.
 */
export function StreamVideo({ src, poster, className }: { src: string; poster?: string; className?: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(false);
  const [index, setIndex] = useState(0);
  const sources = withHlsVariants([src]);
  const current = sources[index];

  // Attache la source seulement à l'approche de l'écran.
  useEffect(() => {
    const el = videoRef.current;
    if (!el || visible) return;
    const io = new IntersectionObserver((entries) => entries[0]?.isIntersecting && setVisible(true), { rootMargin: '300px' });
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);

  useEffect(() => {
    setIndex(0);
  }, [src]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !visible || !current) return;
    let cancelled = false;
    let destroy: (() => void) | undefined;
    const next = () => !cancelled && setIndex((i) => (i < sources.length - 1 ? i + 1 : i));

    if (isHlsUrl(current) && !el.canPlayType('application/vnd.apple.mpegurl')) {
      void import('hls.js')
        .then(({ default: Hls }) => {
          if (cancelled) return;
          if (!Hls.isSupported()) return next();
          // autoStartLoad: false → seul le manifeste est lu ; les segments partent au clic sur lecture.
          const hls = new Hls({ ...FAST_START_HLS_CONFIG, autoStartLoad: false });
          let loading = false;
          const start = () => {
            if (loading) return;
            loading = true;
            hls.startLoad(-1);
          };
          hls.on(Hls.Events.ERROR, (_e, data) => {
            if (data.fatal) {
              hls.destroy();
              next();
            }
          });
          el.addEventListener('play', start);
          hls.loadSource(current);
          hls.attachMedia(el);
          destroy = () => {
            el.removeEventListener('play', start);
            hls.destroy();
          };
        })
        .catch(() => next());
    } else {
      el.src = current;
    }

    return () => {
      cancelled = true;
      destroy?.();
      el.removeAttribute('src');
      el.load();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, current]);

  return (
    <video
      ref={videoRef}
      poster={poster}
      controls
      playsInline
      preload="none"
      onError={(e) => {
        // Erreur d'un fichier lu directement (MP4 ou HLS natif) : source suivante.
        if (e.currentTarget.currentSrc && index < sources.length - 1) setIndex((i) => i + 1);
      }}
      className={cn('max-h-[560px] w-full rounded-xl bg-night', className)}
    />
  );
}
