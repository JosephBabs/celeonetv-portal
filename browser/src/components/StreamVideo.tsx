import { useEffect, useRef, useState, type RefObject } from 'react';
import { cn } from '@/lib/utils';
import { FAST_START_HLS_CONFIG, isHlsUrl, playbackSources } from '@/lib/videoSources';

/**
 * Attache une source à une balise <video> : HLS via hls.js (ou nativement sur Safari),
 * fichier direct sinon. Une source en erreur passe à la suivante.
 * `lazySegments` : seul le manifeste est lu ; les segments partent au premier « play ».
 */
export function useVideoSource(ref: RefObject<HTMLVideoElement | null>, sources: string[], enabled: boolean, lazySegments = true) {
  const [index, setIndex] = useState(0);
  const key = sources.join('|');
  const current = sources[index];

  useEffect(() => setIndex(0), [key]);

  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled || !current) return;
    let cancelled = false;
    let destroy: (() => void) | undefined;
    const next = () => !cancelled && setIndex((i) => (i < sources.length - 1 ? i + 1 : i));
    const onError = () => el.currentSrc && next();

    if (isHlsUrl(current) && !el.canPlayType('application/vnd.apple.mpegurl')) {
      void import('hls.js')
        .then(({ default: Hls }) => {
          if (cancelled) return;
          if (!Hls.isSupported()) return next();
          const hls = new Hls({ ...FAST_START_HLS_CONFIG, autoStartLoad: !lazySegments });
          let loading = !lazySegments;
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
          // Lecture automatique demandée (reels) : démarre dès que le manifeste est lu.
          hls.on(Hls.Events.MANIFEST_PARSED, () => el.autoplay && void el.play().catch(() => undefined));
          hls.loadSource(current);
          hls.attachMedia(el);
          if (!el.paused) start();
          destroy = () => {
            el.removeEventListener('play', start);
            hls.destroy();
          };
        })
        .catch(() => next());
    } else {
      el.addEventListener('error', onError);
      el.src = current;
      destroy = () => el.removeEventListener('error', onError);
    }

    return () => {
      cancelled = true;
      destroy?.();
      el.removeAttribute('src');
      el.load();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, current]);
}

/**
 * Vidéo de publication en lecture progressive : rien n'est téléchargé avant
 * l'approche de l'écran, flux HLS adaptatif d'abord, MP4 en secours.
 * `onPlayed` est appelé une fois après 3 s de lecture réelle (compteur de vues).
 */
export function StreamVideo({ src, poster, className, onPlayed }: { src: string; poster?: string; className?: string; onPlayed?: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(false);
  const playedRef = useRef(false);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || visible) return;
    const io = new IntersectionObserver((entries) => entries[0]?.isIntersecting && setVisible(true), { rootMargin: '300px' });
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);

  useVideoSource(videoRef, playbackSources(src), visible);

  return (
    <video
      ref={videoRef}
      poster={poster}
      controls
      playsInline
      preload="none"
      onTimeUpdate={(e) => {
        if (!playedRef.current && e.currentTarget.currentTime >= 3) {
          playedRef.current = true;
          onPlayed?.();
        }
      }}
      className={cn('max-h-[560px] w-full rounded-xl bg-night', className)}
    />
  );
}
