import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowDownWideNarrow, ThumbsUp } from 'lucide-react';
import { api } from '@/lib/api';
import { accountName, useApp } from '@/store/app';
import { toast } from '@/store/ui';
import { cn, compactNumber, timeAgo } from '@/lib/utils';

/**
 * YouTube-style engagement for catalog videos, on the same store as the app:
 *   videos/<id>/reactions/<uid>   (one like per account)
 *   videos/<id>/comments/<id>     (text, author, createdAtMs)
 */

type Collection = 'videos' | 'movies';
type CommentRow = { id: string; text: string; userName: string; userAvatar?: string; createdAtMs: number; likes: number; isCreatorReply?: boolean };

function newId() {
  return `w${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

function listItems(raw: unknown): Array<{ id: string; data: Record<string, unknown> }> {
  const r = raw as { items?: unknown[]; data?: unknown[] } | unknown[] | null;
  const arr = Array.isArray(r) ? r : Array.isArray((r as { items?: unknown[] })?.items) ? (r as { items: unknown[] }).items : [];
  return arr.map((x) => {
    const o = (x || {}) as { id?: string; data?: Record<string, unknown> };
    return { id: String(o.id || ''), data: (o.data || (x as Record<string, unknown>)) as Record<string, unknown> };
  });
}

/** Like pill with the real count. */
export function useVideoLike(contentId: string, collection: Collection = 'videos') {
  const account = useApp((s) => s.account);
  const uid = account?.uid || '';
  const [count, setCount] = useState(0);
  const [liked, setLiked] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!contentId || !account?.remote) return;
    let cancelled = false;
    api.getRaw<unknown>(`/v1/resources/${collection}/${encodeURIComponent(contentId)}/reactions`, { __kind: 'collection', per_page: 500 })
      .then((raw) => {
        if (cancelled) return;
        const rows = listItems(raw);
        setCount(rows.length);
        setLiked(!!uid && rows.some((r) => r.id === uid || encodeURIComponent(uid) === r.id));
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [contentId, collection, account?.remote, uid]);

  const toggle = async () => {
    if (!account?.remote || !uid) return false;
    if (busy) return true;
    setBusy(true);
    const next = !liked;
    setLiked(next);
    setCount((c) => Math.max(0, c + (next ? 1 : -1)));
    const path = `/v1/resources/${collection}/${encodeURIComponent(contentId)}/reactions/${encodeURIComponent(uid)}`;
    try {
      if (next) await api.put(path, { data: { userId: uid, contentId, reaction: 'like', updatedAtMs: Date.now() } });
      else await api.delete(path);
    } catch {
      setLiked(!next);
      setCount((c) => Math.max(0, c + (next ? -1 : 1)));
      toast("L'action n'a pas pu être enregistrée.");
    } finally {
      setBusy(false);
    }
    return true;
  };

  return { count, liked, toggle, signedIn: !!account?.remote };
}

export function VideoComments({ contentId, collection = 'videos' }: { contentId: string; collection?: Collection }) {
  const account = useApp((s) => s.account);
  const location = useLocation();
  const [items, setItems] = useState<CommentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const [sending, setSending] = useState(false);
  const [sort, setSort] = useState<'top' | 'new'>('new');
  const base = `/v1/resources/${collection}/${encodeURIComponent(contentId)}/comments`;

  const load = useCallback(async () => {
    if (!account?.remote) { setLoading(false); return; }
    setLoading(true);
    try {
      const raw = await api.getRaw<unknown>(base, { __kind: 'collection', per_page: 200, sort: 'createdAtMs', direction: 'desc' });
      setItems(listItems(raw)
        .filter((r) => !r.data.parentId && !['hidden', 'held', 'pending'].includes(String(r.data.status || '').toLowerCase()))
        .map((r) => ({
          id: r.id,
          text: String(r.data.text ?? r.data.comment ?? ''),
          userName: String(r.data.userName ?? r.data.authorName ?? 'Membre'),
          userAvatar: String(r.data.userAvatar ?? r.data.authorAvatar ?? '') || undefined,
          createdAtMs: Number(r.data.createdAtMs || 0) || Date.parse(String(r.data.createdAt || '')) || 0,
          likes: Number(r.data.likes || 0),
          isCreatorReply: !!r.data.isCreatorReply,
        })));
    } catch {
      /* keep whatever is shown */
    } finally {
      setLoading(false);
    }
  }, [account?.remote, base]);
  useEffect(() => { void load(); }, [load]);

  const send = async () => {
    const value = text.trim();
    if (!value || !account?.remote) return;
    setSending(true);
    const id = newId();
    const row: CommentRow = { id, text: value, userName: accountName(account), userAvatar: account.avatar, createdAtMs: Date.now(), likes: 0 };
    setItems((prev) => [row, ...prev]);
    setText('');
    setFocused(false);
    try {
      await api.put(`${base}/${id}`, { data: { text: value, userId: account.uid || account.id, userName: row.userName, userAvatar: account.avatar || '', createdAtMs: row.createdAtMs, status: 'published', source: 'web' } });
    } catch {
      setItems((prev) => prev.filter((c) => c.id !== id));
      setText(value);
      toast("Le commentaire n'a pas pu être publié.");
    } finally {
      setSending(false);
    }
  };

  const sorted = sort === 'top' ? [...items].sort((a, b) => b.likes - a.likes || b.createdAtMs - a.createdAtMs) : items;

  return (
    <section className="pt-2">
      <div className="mb-4 flex items-center gap-6">
        <h2 className="text-[19px] font-black text-ink">{items.length ? `${compactNumber(items.length)} commentaire${items.length > 1 ? 's' : ''}` : 'Commentaires'}</h2>
        {items.length > 1 && (
          <button onClick={() => setSort((s) => (s === 'new' ? 'top' : 'new'))} className="flex items-center gap-1.5 text-[14px] font-bold text-ink">
            <ArrowDownWideNarrow size={18} /> {sort === 'new' ? 'Plus récents' : 'Les plus aimés'}
          </button>
        )}
      </div>

      {account?.remote ? (
        <div className="mb-6 flex gap-3">
          {account.avatar ? <img src={account.avatar} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" /> : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-600 font-black text-white">{accountName(account).slice(0, 1).toUpperCase()}</span>}
          <div className="flex-1">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              onFocus={() => setFocused(true)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }}
              placeholder="Ajouter un commentaire…"
              maxLength={2000}
              className="w-full border-b border-line bg-transparent pb-1.5 text-[14px] text-ink outline-none transition focus:border-ink"
            />
            {(focused || text) && (
              <div className="mt-2 flex justify-end gap-2">
                <button onClick={() => { setText(''); setFocused(false); }} className="rounded-full px-4 py-2 text-[14px] font-bold text-ink hover:bg-surface-sunken">Annuler</button>
                <button onClick={send} disabled={!text.trim() || sending} className="rounded-full bg-brand-700 px-4 py-2 text-[14px] font-bold text-white disabled:bg-surface-sunken disabled:text-ink-faint">Commenter</button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="mb-6 rounded-2xl bg-surface-sunken p-4 text-[14px] text-ink-soft">
          <Link to="/connexion" state={{ from: location.pathname + location.search }} className="font-bold text-brand-700 hover:underline">Connectez-vous</Link> pour lire et écrire des commentaires.
        </div>
      )}

      {loading ? (
        <div className="space-y-5">{[0, 1, 2].map((i) => <div key={i} className="flex gap-3"><div className="h-10 w-10 animate-pulse rounded-full bg-surface-sunken" /><div className="flex-1 space-y-2"><div className="h-3 w-32 animate-pulse rounded bg-surface-sunken" /><div className="h-3 w-3/4 animate-pulse rounded bg-surface-sunken" /></div></div>)}</div>
      ) : account?.remote && !items.length ? (
        <p className="text-[14px] text-ink-muted">Soyez le premier à commenter.</p>
      ) : (
        <ul className="space-y-5">
          {sorted.map((c) => (
            <li key={c.id} className="flex gap-3">
              {c.userAvatar ? <img src={c.userAvatar} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" /> : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-mint-100 font-black text-brand-700">{c.userName.slice(0, 1).toUpperCase()}</span>}
              <div className="min-w-0">
                <p className="text-[13px]"><span className={cn('font-bold text-ink', c.isCreatorReply && 'rounded-full bg-ink px-2 py-0.5 text-white')}>@{c.userName}</span> <span className="text-ink-muted">{c.createdAtMs ? timeAgo(new Date(c.createdAtMs).toISOString()) : ''}</span></p>
                <p className="mt-0.5 whitespace-pre-line break-words text-[14px] text-ink">{c.text}</p>
                {c.likes > 0 && <p className="mt-1 flex items-center gap-1 text-[12px] text-ink-muted"><ThumbsUp size={13} /> {compactNumber(c.likes)}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
