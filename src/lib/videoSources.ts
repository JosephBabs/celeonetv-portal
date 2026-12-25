/**
 * Lecture rapide des vidéos Cèlè One.
 *
 * Chaque vidéo envoyée sur le serveur (publications, reels, Creator Studio) est
 * aussi découpée en flux adaptatif HLS : `<fichier>_hls/master.m3u8`
 * (1280p / 854p / 640p). Le flux HLS démarre en basse qualité puis monte, alors
 * que le MP4 d'origine (souvent 10 à 120 Mo) doit être téléchargé en grande partie
 * avant de jouer sur une connexion lente.
 *
 * Ces fonctions placent la version HLS devant le MP4 ; le lecteur repasse sur le
 * MP4 si le flux n'existe pas (anciennes vidéos).
 */

const OWN_UPLOAD = /^https:\/\/(?:api|cdn)\.celeonetv\.com\/(?:storage\/)?uploads\/.+\.(?:mp4|mov|m4v)(?:[?#].*)?$/i;

/** Adresse du flux HLS généré pour un MP4 du serveur Cèlè One, sinon null. */
export function hlsVariantFor(url: string): string | null {
  if (!url || !OWN_UPLOAD.test(url) || /_hls\//i.test(url)) return null;
  return url.replace(/\.(?:mp4|mov|m4v)(?:[?#].*)?$/i, '_hls/master.m3u8');
}

/** Ajoute devant chaque MP4 du serveur sa version HLS (sans doublons, ordre conservé). */
export function withHlsVariants(sources: string[]): string[] {
  const out: string[] = [];
  const push = (u: string) => {
    if (u && !out.includes(u)) out.push(u);
  };
  for (const src of sources) {
    const hls = hlsVariantFor(src);
    if (hls) push(hls);
    push(src);
  }
  return out;
}

/** Flux adaptatif (HLS) : extension .m3u8 ou adresse typique d'un manifeste. */
export const isHlsUrl = (src: string) => /\.m3u8(\?|#|$)|\/manifest(\.|\/|\?|$)|\/playlist\.m3u|format=m3u8|\/hls\//i.test(src);

/** Réglages hls.js pour un démarrage rapide de la vidéo à la demande. */
/**
 * Direct (live) : comme YouTube sur un réseau lent. On démarre sur une qualité prudente, on joue ~8 s derrière
 * le direct avec 30 s de réserve, on descend vite de qualité quand le débit baisse et on remonte prudemment.
 * Le serveur publie 720p / 480p / 360p + l'original (segments de 2 s alignés).
 */
export const LIVE_HLS_CONFIG = {
  enableWorker: true,
  lowLatencyMode: false,
  startLevel: -1,
  abrEwmaDefaultEstimate: 500_000,
  abrBandWidthFactor: 0.8,
  abrBandWidthUpFactor: 0.6,
  capLevelToPlayerSize: true,
  liveSyncDurationCount: 4,
  liveMaxLatencyDurationCount: 15,
  maxLiveSyncPlaybackRate: 1.05,
  maxBufferLength: 30,
  maxMaxBufferLength: 60,
  backBufferLength: 30,
  fragLoadingMaxRetry: 8,
  fragLoadingRetryDelay: 500,
  levelLoadingMaxRetry: 8,
  manifestLoadingMaxRetry: 6,
  nudgeMaxRetry: 10,
};

type HlsLike = { startLoad: (p?: number) => void; recoverMediaError: () => void };
/**
 * Erreur fatale d'un direct : on relance le chargement (réseau) ou on répare le décodage (média) plusieurs fois
 * avant d'abandonner, au lieu de couper la lecture à la première coupure réseau.
 */
export function liveErrorRecovery(hls: HlsLike, giveUp: () => void, maxTries = 12) {
  let tries = 0;
  let last = 0;
  return (_event: unknown, data: { fatal?: boolean; type?: string }) => {
    if (!data.fatal) return;
    const now = Date.now();
    if (now - last > 60_000) tries = 0; // a calm minute resets the count
    last = now;
    if (++tries > maxTries) return giveUp();
    if (data.type === 'mediaError') hls.recoverMediaError();
    else if (data.type === 'networkError') window.setTimeout(() => hls.startLoad(-1), Math.min(8000, 500 * tries));
    else giveUp();
  };
}

export const FAST_START_HLS_CONFIG = {
  enableWorker: true,
  // Démarre sur une estimation prudente (≈ 640p) puis adapte au débit réel.
  startLevel: -1,
  abrEwmaDefaultEstimate: 900_000,
  capLevelToPlayerSize: true,
  // Mémoire tampon courte : la lecture commence dès les premiers segments.
  maxBufferLength: 20,
  maxMaxBufferLength: 60,
  backBufferLength: 30,
  startFragPrefetch: true,
  fragLoadingMaxRetry: 3,
  manifestLoadingMaxRetry: 1,
};
