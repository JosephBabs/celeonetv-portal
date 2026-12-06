import { API_URL } from '@/lib/api';
import { appStore } from '@/store/app';

const VIEWER_KEY = 'celeone.viewerId';

/** Identifiant anonyme stable de ce navigateur (même clé que le compteur du catalogue). */
export function guestViewerId() {
  try {
    let id = localStorage.getItem(VIEWER_KEY);
    if (!id) {
      id = `w${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(VIEWER_KEY, id);
    }
    return id;
  } catch {
    return `w${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  }
}

const counted = new Set<string>();

/**
 * Compte une vue d'un visiteur sans compte sur une publication / un reel.
 * Le serveur ne compte qu'une vue par navigateur et par contenu toutes les 30 min.
 */
export function countGuestSocialView(type: 'posts' | 'reels', rawId: string) {
  if (appStore.get().account) return;
  const id = rawId.replace(/^(?:api-(?:live-|song-)?)+/, '');
  const key = `${type}:${id}`;
  if (!id || counted.has(key)) return;
  counted.add(key);
  const body = JSON.stringify({ viewerId: guestViewerId() });
  const send = (t: 'posts' | 'reels') =>
    fetch(`${API_URL}/v1/public/social/${t}/${encodeURIComponent(id)}/view`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body,
    });
  // Un reel peut être référencé par l'id de sa publication : on essaie l'autre type en cas de 404.
  void send(type)
    .then((r) => (r.status === 404 ? send(type === 'reels' ? 'posts' : 'reels') : r))
    .catch(() => undefined);
}
