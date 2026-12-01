export type Testament = 'ancien' | 'nouveau';
export type BibleLang = 'fr' | 'en' | 'yo' | 'goun';

export interface BibleBook {
  slug: string;
  name: string;
  testament: Testament;
  chapters: number;
}

const ot: [string, string, number][] = [
  ['genese', 'Genèse', 50], ['exode', 'Exode', 40], ['levitique', 'Lévitique', 27], ['nombres', 'Nombres', 36], ['deuteronome', 'Deutéronome', 34],
  ['josue', 'Josué', 24], ['juges', 'Juges', 21], ['ruth', 'Ruth', 4], ['1-samuel', '1 Samuel', 31], ['2-samuel', '2 Samuel', 24],
  ['1-rois', '1 Rois', 22], ['2-rois', '2 Rois', 25], ['1-chroniques', '1 Chroniques', 29], ['2-chroniques', '2 Chroniques', 36], ['esdras', 'Esdras', 10],
  ['nehemie', 'Néhémie', 13], ['esther', 'Esther', 10], ['job', 'Job', 42], ['psaumes', 'Psaumes', 150], ['proverbes', 'Proverbes', 31],
  ['ecclesiaste', 'Ecclésiaste', 12], ['cantique', 'Cantique des cantiques', 8], ['esaie', 'Ésaïe', 66], ['jeremie', 'Jérémie', 52], ['lamentations', 'Lamentations', 5],
  ['ezechiel', 'Ézéchiel', 48], ['daniel', 'Daniel', 12], ['osee', 'Osée', 14], ['joel', 'Joël', 3], ['amos', 'Amos', 9],
  ['abdias', 'Abdias', 1], ['jonas', 'Jonas', 4], ['michee', 'Michée', 7], ['nahum', 'Nahum', 3], ['habacuc', 'Habacuc', 3],
  ['sophonie', 'Sophonie', 3], ['aggee', 'Aggée', 2], ['zacharie', 'Zacharie', 14], ['malachie', 'Malachie', 4],
];
const nt: [string, string, number][] = [
  ['matthieu', 'Matthieu', 28], ['marc', 'Marc', 16], ['luc', 'Luc', 24], ['jean', 'Jean', 21], ['actes', 'Actes', 28],
  ['romains', 'Romains', 16], ['1-corinthiens', '1 Corinthiens', 16], ['2-corinthiens', '2 Corinthiens', 13], ['galates', 'Galates', 6], ['ephesiens', 'Éphésiens', 6],
  ['philippiens', 'Philippiens', 4], ['colossiens', 'Colossiens', 4], ['1-thessaloniciens', '1 Thessaloniciens', 5], ['2-thessaloniciens', '2 Thessaloniciens', 3], ['1-timothee', '1 Timothée', 6],
  ['2-timothee', '2 Timothée', 4], ['tite', 'Tite', 3], ['philemon', 'Philémon', 1], ['hebreux', 'Hébreux', 13], ['jacques', 'Jacques', 5],
  ['1-pierre', '1 Pierre', 5], ['2-pierre', '2 Pierre', 3], ['1-jean', '1 Jean', 5], ['2-jean', '2 Jean', 1], ['3-jean', '3 Jean', 1],
  ['jude', 'Jude', 1], ['apocalypse', 'Apocalypse', 22],
];

export const bibleBooks: BibleBook[] = [
  ...ot.map(([slug, name, chapters]) => ({ slug, name, chapters, testament: 'ancien' as const })),
  ...nt.map(([slug, name, chapters]) => ({ slug, name, chapters, testament: 'nouveau' as const })),
];

export const bibleLanguages: { id: BibleLang; label: string; short: string }[] = [
  { id: 'fr', label: 'Français', short: 'FR' },
  { id: 'en', label: 'English', short: 'EN' },
  { id: 'yo', label: 'Yoruba', short: 'YO' },
  { id: 'goun', label: 'Fon / Goun', short: 'FON' },
];

export function getBook(slug: string) {
  return bibleBooks.find((b) => b.slug === slug);
}

/* ───────── Texte biblique réel ─────────
 * Même source que l'application mobile (Louis Segond 1910, KJV, Bíbélì Mímọ́
 * yoruba, Biblu fon/goun), découpée par livre dans /public/bible/<langue>/<livre>.json
 * (tableau de chapitres, chacun un tableau de versets). Chargé à la demande et
 * gardé en mémoire : un seul petit fichier par livre consulté.
 */
const bookCache = new Map<string, Promise<string[][] | null>>();

export function loadBook(bookSlug: string, lang: BibleLang): Promise<string[][] | null> {
  const key = `${lang}/${bookSlug}`;
  let pending = bookCache.get(key);
  if (!pending) {
    pending = fetch(`/bible/${lang}/${encodeURIComponent(bookSlug)}.json`)
      .then((r) => (r.ok ? (r.json() as Promise<string[][]>) : null))
      .catch(() => null);
    bookCache.set(key, pending);
    void pending.then((v) => { if (!v) bookCache.delete(key); });
  }
  return pending;
}

/** Versets d'un chapitre (null si indisponible dans cette langue). */
export async function getChapter(bookSlug: string, chapter: number, lang: BibleLang): Promise<string[] | null> {
  const book = getBook(bookSlug);
  if (!book || chapter < 1 || chapter > book.chapters) return null;
  const chapters = await loadBook(bookSlug, lang);
  const verses = chapters?.[chapter - 1];
  return verses && verses.length ? verses.filter((v) => typeof v === 'string') : null;
}

export function nextChapter(slug: string, chapter: number): { slug: string; chapter: number } | null {
  const i = bibleBooks.findIndex((b) => b.slug === slug);
  const book = bibleBooks[i];
  if (!book) return null;
  if (chapter < book.chapters) return { slug, chapter: chapter + 1 };
  const next = bibleBooks[i + 1];
  return next ? { slug: next.slug, chapter: 1 } : null;
}

export function prevChapter(slug: string, chapter: number): { slug: string; chapter: number } | null {
  const i = bibleBooks.findIndex((b) => b.slug === slug);
  if (i < 0) return null;
  if (chapter > 1) return { slug, chapter: chapter - 1 };
  const prev = bibleBooks[i - 1];
  return prev ? { slug: prev.slug, chapter: prev.chapters } : null;
}
