import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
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
  const { channelId = '' } = useParams();
  const [channel, setChannel] = useState<Channel | null>(null);
  const [onAir, setOnAir] = useState<boolean | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading');
  const [copied, setCopied] = useState(false);
  const shareUrl = `https://celeonetv.com/tv/${encodeURIComponent(channelId)}`;

  useEffect(() => {
    let cancelled = false;
    setState('loading');
    api.get<Channel[]>('/v1/public/channels')
      .then((list) => {
        if (cancelled) return;
        const found = (Array.isArray(list) ? list : []).find((c) => c.id === channelId) || null;
        setChannel(found);
        setState(found ? 'ready' : 'missing');
        if (found?.name) document.title = `${found.name} en direct | Cèlè One TV`;
      })
      .catch(() => !cancelled && setState('missing'));
    return () => { cancelled = true; };
  }, [channelId]);

  // On-air status comes from the server (HLS playlist really being written).
  useEffect(() => {
    let cancelled = false;
    const check = () => api.get<LiveChannel[]>('/v1/public/tv/live')
      .then((list) => { if (!cancelled) setOnAir((Array.isArray(list) ? list : []).some((c) => c.id === channelId)); })
      .catch(() => undefined);
    void check();
    const timer = window.setInterval(check, POLL_MS);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [channelId]);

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
            <MediaPlayer sources={sources} live title={name} poster={logo} />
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
    </div>
  );
}
