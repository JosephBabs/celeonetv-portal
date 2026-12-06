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

/**
 * Liens de lecture pour une vidéo, du plus rapide au plus sûr :
 * - MP4 du serveur → [HLS généré, MP4]
 * - HLS du serveur (`…_hls/master.m3u8`) → [HLS, MP4 d'origine]
 * - autre lien → [lien]
 */
export function playbackSources(url: string): string[] {
  if (!url) return [];
  const own = /^https:\/\/(?:api|cdn)\.celeonetv\.com\/(?:storage\/)?uploads\//i;
  if (own.test(url) && /_hls\/master\.m3u8(?:[?#].*)?$/i.test(url)) {
    return [url, url.replace(/_hls\/master\.m3u8(?:[?#].*)?$/i, '.mp4')];
  }
  return withHlsVariants([url]);
}
