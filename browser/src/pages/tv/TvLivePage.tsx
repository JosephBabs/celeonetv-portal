import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChevronRight, Copy, Radio, Share2, Smartphone, Tv } from 'lucide-react';
import { MediaPlayer } from '@/components/MediaPlayer';
import { Button } from '@/components/ui/Button';
import { api } from '@/lib/api';

type Channel = { id: string; name?: string; description?: string; logo?: string; image?: string; streamLink?: string; subscriberCount?: number };
type LiveChannel = { id: string; name: string; logo?: string; streamLink: string };

const POLL_MS = 30_000;

/**
 * Shared live TV link: https://celeonetv.com/tv/<channelId>.
 * In the app the same URL deep-links to the TV player; in a browser this page
 * plays the stream (HLS) and offers to open it in the app.
 */
export function TvLivePage() {
  const { channelId: routeId = '' } = useParams();
  const navigate = useNavigate();
  const [channels, setChannels] = useState<Channel[]>([]);
  const [liveIds, setLiveIds] = useState<string[] | null>(null);
  const [listState, setListState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api.get<Channel[]>('/v1/public/channels')
      .then((list) => { if (!cancelled) { setChannels(Array.isArray(list) ? list : []); setListState('ready'); } })
      .catch(() => !cancelled && setListState('error'));
    return () => { cancelled = true; };
  }, []);

  // On-air status comes from the server (HLS playlist really being written).
  useEffect(() => {
    let cancelled = false;
    const check = () => api.get<LiveChannel[]>('/v1/public/tv/live')
      .then((list) => { if (!cancelled) setLiveIds((Array.isArray(list) ? list : []).map((c) => c.id)); })
      .catch(() => undefined);
    void check();
    const timer = window.setInterval(check, POLL_MS);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, []);

  const sorted = useMemo(() => [...channels].sort((a, b) => Number((liveIds || []).includes(b.id)) - Number((liveIds || []).includes(a.id))), [channels, liveIds]);
  const channelId = routeId || sorted.find((c) => (liveIds || []).includes(c.id))?.id || sorted.find((c) => c.streamLink)?.id || '';
  const channel = channels.find((c) => c.id === channelId) || null;
  const state: 'loading' | 'ready' | 'missing' = listState === 'loading' ? 'loading' : channel ? 'ready' : 'missing';
  const onAir: boolean | null = liveIds === null ? null : liveIds.includes(channelId);
  const shareUrl = `https://celeonetv.com/tv/${encodeURIComponent(channelId)}`;
  useEffect(() => { if (channel?.name) document.title = `${channel.name} | Cèlè One TV`; }, [channel?.name]);

  const sources = useMemo(() => (channel?.streamLink ? [channel.streamLink] : []), [channel?.streamLink]);
  const name = channel?.name || 'Cèlè One TV';
  const logo = channel?.logo || channel?.image;

  const share = async () => {
    const data = { title: name, text: `🔴 ${name} en direct sur Cèlè One TV`, url: shareUrl };
    try {
      if (navigator.share) { await navigator.share(data); return; }
    } catch { /* cancelled */ }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch { /* ignore */ }
  };

  const openInApp = () => {
    window.location.href = `celeone://tv/${encodeURIComponent(channelId)}`;
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <nav aria-label="Fil d'Ariane" className="flex flex-wrap items-center gap-1 text-[13px] text-ink-muted">
        <Link to="/accueil" className="hover:text-brand-700 hover:underline">Accueil</Link>
        <ChevronRight size={14} />
        <Link to="/streaming" className="hover:text-brand-700 hover:underline">Streaming</Link>
        <ChevronRight size={14} />
        <span className="font-semibold text-ink">{name}</span>
      </nav>

      <section className="card overflow-hidden">
        <div className="relative aspect-video w-full bg-night">
          {state === 'loading' ? (
            <div className="flex h-full items-center justify-center"><span className="h-12 w-12 animate-spin rounded-full border-4 border-white/25 border-t-white" /></div>
          ) : state === 'missing' ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center text-white">
              <Tv size={34} /><p className="text-lg font-black">Chaîne introuvable</p>
              <p className="text-sm text-white/70">Ce lien n'est plus valide.</p>
            </div>
          ) : onAir === false ? (
            <div className="relative flex h-full flex-col items-center justify-center gap-3 px-6 text-center text-white">
              {logo && <img src={logo} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25 blur-sm" />}
              <span className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10"><Radio size={30} /></span>
              <p className="relative text-xl font-black">{name} n'est pas en direct</p>
              <p className="relative text-sm text-white/75">Revenez plus tard ou ouvrez l'application pour être notifié.</p>
            </div>
          ) : (
            <MediaPlayer key={channelId} sources={sources} live title={name} poster={logo} gateGuests />
          )}
          {onAir && (
            <span className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-md bg-danger px-2 py-1 text-[11px] font-black uppercase tracking-wide text-white">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> En direct
            </span>
          )}
        </div>

        <div className="flex flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="h-12 w-12 flex-none overflow-hidden rounded-full border-2 border-danger/70 bg-surface-sunken">
              {logo ? <img src={logo} alt="" className="h-full w-full object-cover" /> : <Tv className="m-3 text-brand-700" size={22} />}
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-[19px] font-black text-ink">{name}</h1>
              <p className="truncate text-meta text-ink-muted">{channel?.description || 'Cèlè One TV'}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button icon={copied ? Copy : Share2} variant="ghost" onClick={share}>{copied ? 'Lien copié' : 'Partager'}</Button>
            <Button icon={Smartphone} onClick={openInApp}>Ouvrir dans l'app</Button>
          </div>
        </div>
      </section>

      <section className="card px-4 py-4 sm:px-6">
        <h2 className="mb-3 text-[17px] font-black text-ink">Chaînes Cèlè One TV</h2>
        {listState === 'loading' ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-surface-sunken" />)}</div>
        ) : !sorted.length ? (
          <p className="text-ink-muted">Aucune chaîne pour le moment.</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {sorted.map((c) => {
              const live = (liveIds || []).includes(c.id);
              const active = c.id === channelId;
              const art = c.logo || c.image;
              return (
                <button
                  key={c.id}
                  onClick={() => navigate(`/tv/${encodeURIComponent(c.id)}`)}
                  className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition ${active ? 'border-brand-500 bg-brand-50' : 'border-line bg-surface hover:border-brand-300'}`}
                >
                  <span className={`relative h-12 w-12 flex-none overflow-hidden rounded-full border-2 ${live ? 'border-danger' : 'border-line'} bg-surface-sunken`}>
                    {art ? <img src={art} alt="" className="h-full w-full object-cover" /> : <Tv className="m-3 text-brand-700" size={20} />}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] font-black text-ink">{c.name || 'Chaîne'}</span>
                    {live ? (
                      <span className="mt-0.5 inline-flex items-center gap-1 rounded bg-danger px-1.5 text-[10px] font-black text-white"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> EN DIRECT</span>
                    ) : (
                      <span className="mt-0.5 block text-meta text-ink-muted">{c.streamLink ? 'Hors antenne' : 'Pas de direct'}</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
