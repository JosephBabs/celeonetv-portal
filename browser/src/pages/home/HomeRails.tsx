import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Play, Tv } from 'lucide-react';
import { useRemoteFeed } from '@/services/feed';
import { api } from '@/lib/api';
import type { Post } from '@/data/types';
import { cn } from '@/lib/utils';
import { PostCard } from '@/components/feed/PostCard';

/** Laptop/desktop (>= 992px): vertical, Facebook-style posts. Phones: horizontal rows like the app. */
function useDesktop() {
  const query = '(min-width: 992px)';
  const [desktop, setDesktop] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const on = () => setDesktop(m.matches);
    on();
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return desktop;
}
const DESKTOP_POSTS_PER_GROUP = 4;

/**
 * Home as on the mobile app (modules/homescreen): newest posts first, grouped
 * into horizontal rows — priority posts, then News / Reforms / Decisions…,
 * a "Live on TV now" row right after News, category chips, and "Other
 * publications". Same data source and order as the app.
 */

const PRIMARY = ['news', 'reforms', 'decisions'];
const OTHER = 'other_publications';
const LABELS: Record<string, string> = {
  news: 'Actualités', actualite: 'Actualités', announcements: 'Annonces', announcement: 'Annonces',
  reforms: 'Réformes', reform: 'Réformes', decisions: 'Décisions', decision: 'Décisions',
  events: 'Événements', event: 'Événements', agenda: 'Agenda', [OTHER]: 'Autres publications',
};
const label = (key: string) => LABELS[key] || key.charAt(0).toUpperCase() + key.slice(1);
const section = (category?: string) => (PRIMARY.includes(String(category || '')) ? String(category) : OTHER);
const thumb = (p: Post) => p.images?.[0] || p.videoPosters?.find(Boolean) || '';
const time = (p: Post) => Date.parse(p.createdAt) || 0;

type LiveChannel = { id: string; name: string; logo?: string };

function Rail({ title, posts, onOpen, onSeeAll }: { title: string; posts: Post[]; onOpen: (id: string) => void; onSeeAll?: () => void }) {
  const desktop = useDesktop();
  const ref = useRef<HTMLDivElement>(null);
  const scroll = (dir: number) => ref.current?.scrollBy({ left: dir * (ref.current.clientWidth * 0.8), behavior: 'smooth' });
  if (!posts.length) return null;
  if (desktop) {
    return (
      <section className="mb-8">
        <div className="mb-3 flex items-center justify-between border-b border-line pb-2">
          <h2 className="text-[18px] font-black text-ink">{title}</h2>
          {onSeeAll && posts.length > DESKTOP_POSTS_PER_GROUP && <button onClick={onSeeAll} className="text-[13px] font-bold text-brand-700 hover:underline">Voir tout ({posts.length})</button>}
        </div>
        <div className="space-y-4">
          {posts.slice(0, DESKTOP_POSTS_PER_GROUP).map((p) => <PostCard key={p.id} post={p} onOpen={() => onOpen(p.id)} />)}
        </div>
      </section>
    );
  }
  return (
    <section className="mb-6">
      <div className="mb-2.5 flex items-center justify-between px-1">
        <h2 className="text-[17px] font-black text-ink">{title}</h2>
        <div className="flex items-center gap-1">
          <span className="mr-1 hidden text-meta font-semibold text-ink-faint sm:inline">Glissez →</span>
          <button onClick={() => scroll(-1)} className="hidden h-8 w-8 items-center justify-center rounded-full border border-line bg-surface text-ink-soft hover:bg-mint-50 lg:flex" aria-label="Précédent"><ChevronLeft size={16} /></button>
          <button onClick={() => scroll(1)} className="hidden h-8 w-8 items-center justify-center rounded-full border border-line bg-surface text-ink-soft hover:bg-mint-50 lg:flex" aria-label="Suivant"><ChevronRight size={16} /></button>
          {onSeeAll && <button onClick={onSeeAll} className="ml-1 text-[13px] font-bold text-brand-700 hover:underline">Voir tout</button>}
        </div>
      </div>
      <div ref={ref} className="-mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {posts.slice(0, 12).map((p) => {
          const img = thumb(p);
          const video = !!p.videos?.length;
          return (
            <button key={p.id} onClick={() => onOpen(p.id)} className="card card-hover w-[72%] shrink-0 snap-start overflow-hidden text-left sm:w-[46%] lg:w-[31%]">
              <div className="relative aspect-video w-full bg-mint-100">
                {img ? <img src={img} alt="" loading="lazy" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center p-4 text-center text-[13px] font-bold text-brand-800 line-clamp-4">{p.title || p.body.slice(0, 120)}</div>}
                {video && <span className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white"><Play size={18} className="ml-0.5 fill-white" /></span>}
                <span className="absolute left-2 top-2 rounded-md bg-white/90 px-2 py-0.5 text-[11px] font-black text-brand-800">{label(String(p.category || 'news'))}</span>
              </div>
              <div className="p-3">
                <p className="line-clamp-2 text-[14px] font-bold leading-snug text-ink">{p.title || p.body || 'Cèlè One'}</p>
                <p className="mt-1 truncate text-meta text-ink-muted">{p.author?.name || 'Cèlè One'}</p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function LiveTvRow() {
  const [channels, setChannels] = useState<LiveChannel[]>([]);
  useEffect(() => {
    let cancelled = false;
    const load = () => api.get<LiveChannel[]>('/v1/public/tv/live').then((l) => !cancelled && setChannels(Array.isArray(l) ? l : [])).catch(() => undefined);
    void load();
    const t = window.setInterval(load, 30_000);
    return () => { cancelled = true; window.clearInterval(t); };
  }, []);
  if (!channels.length) return null;
  return (
    <section className="mb-6">
      <h2 className="mb-2.5 flex items-center gap-2 px-1 text-[17px] font-black text-ink"><span className="h-2 w-2 animate-pulse rounded-full bg-danger" />En direct sur Cèlè One TV</h2>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {channels.map((c) => (
          <Link key={c.id} to={`/tv/${encodeURIComponent(c.id)}`} className="card card-hover flex w-[92px] shrink-0 flex-col items-center px-2 py-2.5">
            <span className="relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border-2 border-danger bg-surface-sunken">
              {c.logo ? <img src={c.logo} alt="" className="h-full w-full object-cover" /> : <Tv size={20} className="text-brand-700" />}
            </span>
            <span className="-mt-2 rounded bg-danger px-1.5 text-[9px] font-black text-white">LIVE</span>
            <span className="mt-1.5 w-full truncate text-center text-[11.5px] font-bold text-ink">{c.name}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function HomeRails({ onOpen }: { onOpen: (id: string) => void }) {
  const { posts, loading } = useRemoteFeed('accueil', true);
  const desktop = useDesktop();
  const [category, setCategory] = useState<string | null>(null);

  const ordered = useMemo(() => [...posts].sort((a, b) => time(b) - time(a)), [posts]);
  const priority = useMemo(
    () => ordered.filter((p) => (p.priorityScore || 0) > 0 || p.pinned).sort((a, b) => (b.priorityScore || 0) - (a.priorityScore || 0) || time(b) - time(a)),
    [ordered],
  );
  const groups = useMemo(() => {
    const map = new Map<string, Post[]>();
    for (const p of ordered) {
      const key = section(p.category);
      map.set(key, [...(map.get(key) || []), p]);
    }
    return [...PRIMARY.filter((k) => map.has(k)), ...(map.has(OTHER) ? [OTHER] : [])].map((key) => ({ key, posts: map.get(key) || [] }));
  }, [ordered]);
  const chips = useMemo(() => [...new Set(ordered.map((p) => String(p.category || '')).filter(Boolean))], [ordered]);
  const hasNews = groups.some((g) => g.key === 'news');

  if (loading && !posts.length) {
    return (
      <div className="space-y-6">
        {[0, 1].map((i) => (
          <div key={i}>
            <div className="mb-3 h-5 w-40 animate-pulse rounded bg-surface-sunken" />
            <div className="flex gap-3 overflow-hidden">{[0, 1, 2].map((j) => <div key={j} className="aspect-video w-[72%] shrink-0 animate-pulse rounded-2xl bg-surface-sunken sm:w-[46%] lg:w-[31%]" />)}</div>
          </div>
        ))}
      </div>
    );
  }

  if (category) {
    const list = ordered.filter((p) => String(p.category || '') === category || (category === OTHER && section(p.category) === OTHER));
    return (
      <div>
        <button onClick={() => setCategory(null)} className="mb-3 inline-flex items-center gap-1 text-[13px] font-bold text-brand-700 hover:underline"><ChevronLeft size={15} /> Toutes les rubriques</button>
        <h2 className="mb-3 text-[20px] font-black text-ink">{label(category)}</h2>
        {desktop ? (
          <div className="space-y-4">{list.map((p) => <PostCard key={p.id} post={p} onOpen={() => onOpen(p.id)} />)}</div>
        ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {list.map((p) => (
            <button key={p.id} onClick={() => onOpen(p.id)} className="card card-hover overflow-hidden text-left">
              <div className="aspect-video bg-mint-100">{thumb(p) && <img src={thumb(p)} alt="" loading="lazy" className="h-full w-full object-cover" />}</div>
              <div className="p-3"><p className="line-clamp-2 text-[14px] font-bold text-ink">{p.title || p.body}</p><p className="mt-1 text-meta text-ink-muted">{new Date(p.createdAt).toLocaleDateString('fr-FR')}</p></div>
            </button>
          ))}
        </div>
        )}
      </div>
    );
  }

  return (
    <div>
      <Rail title="À la une" posts={priority} onOpen={onOpen} />
      {!hasNews && <LiveTvRow />}
      {groups.filter((g) => g.key !== OTHER).map((g) => (
        <div key={g.key}>
          <Rail title={label(g.key)} posts={g.posts} onOpen={onOpen} onSeeAll={() => setCategory(g.key)} />
          {g.key === 'news' && <LiveTvRow />}
        </div>
      ))}
      {chips.length > 0 && (
        <div className="mb-6 flex gap-2 overflow-x-auto pb-1">
          {chips.map((c) => (
            <button key={c} onClick={() => setCategory(c)} className={cn('shrink-0 rounded-full border border-line bg-surface px-3.5 py-1.5 text-[13px] font-bold text-ink-soft hover:border-brand-300 hover:text-brand-700')}>{label(c)}</button>
          ))}
        </div>
      )}
      {groups.filter((g) => g.key === OTHER).map((g) => (
        <Rail key={g.key} title={label(OTHER)} posts={g.posts} onOpen={onOpen} onSeeAll={() => setCategory(OTHER)} />
      ))}
    </div>
  );
}
