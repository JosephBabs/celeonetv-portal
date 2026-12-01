/**
 * Content translation, same provider as the mobile app (TranslatedText):
 * Google's public translate endpoint, called from the browser, cached in
 * memory and localStorage. Returns the translation and the detected language.
 */
const CACHE_PREFIX = 'celeone.translation.v1:';
const memory = new Map<string, { text: string; detected: string }>();

/** App/web language ids -> provider codes (Goun is served with Fon, its close relative). */
export function providerLanguage(lang: string): string {
  const id = String(lang || 'fr').toLowerCase();
  if (id.startsWith('en')) return 'en';
  if (id.startsWith('es')) return 'es';
  if (id.startsWith('yo')) return 'yo';
  if (id.startsWith('fon') || id.startsWith('gou') || id.startsWith('goun')) return 'fon';
  return 'fr';
}

function hash(value: string) {
  let h = 2166136261;
  for (let i = 0; i < value.length; i += 1) h = Math.imul(h ^ value.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

export async function translateText(text: string, targetLang: string): Promise<{ text: string; detected: string }> {
  const target = providerLanguage(targetLang);
  const key = `${target}:${hash(text)}:${text.length}`;
  const hit = memory.get(key);
  if (hit) return hit;
  try {
    const stored = localStorage.getItem(CACHE_PREFIX + key);
    if (stored) {
      const parsed = JSON.parse(stored);
      memory.set(key, parsed);
      return parsed;
    }
  } catch { /* storage unavailable */ }

  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(target)}&dt=t&q=${encodeURIComponent(text.slice(0, 4800))}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Translation unavailable (${response.status})`);
  const json = await response.json();
  const translated = Array.isArray(json?.[0]) ? json[0].map((part: unknown[]) => (Array.isArray(part) ? String(part[0] ?? '') : '')).join('') : '';
  const result = { text: translated || text, detected: String(json?.[2] || '') };
  memory.set(key, result);
  try { localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(result)); } catch { /* quota */ }
  return result;
}

export const LANGUAGE_NAMES: Record<string, string> = { fr: 'français', en: 'anglais', es: 'espagnol', yo: 'yoruba', fon: 'fon' };
