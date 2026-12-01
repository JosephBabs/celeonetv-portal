import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, ChevronRight, Clapperboard, HeartHandshake, Lock, Mail, ShieldCheck, Trash2, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { LEGAL_CONTENT, type LegalLocale } from '@/data/legal';
import { useApp } from '@/store/app';
import { api } from '@/lib/api';

const PRIVACY_EMAIL = 'bajos3d@gmail.com';
const FOUNDER_PASS_URL = (import.meta.env.VITE_CHARIOW_FOUNDERS_PASS_URL as string | undefined) || 'https://dzrkqyqp.mychariow.shop/prd_htdw78o8';

function useLocale(): LegalLocale {
  const lang = (typeof navigator !== 'undefined' ? navigator.language : 'fr').toLowerCase();
  return lang.startsWith('fr') ? 'fr' : lang.startsWith('en') ? 'en' : 'fr';
}

function usePageTitle(title: string) {
  useEffect(() => {
    const previous = document.title;
    document.title = `${title} | Cèlè One`;
    return () => { document.title = previous; };
  }, [title]);
}

/* ------------------------------ Shared layout ------------------------------ */

function Breadcrumb({ label }: { label: string }) {
  return (
    <nav aria-label="Fil d'Ariane" className="flex flex-wrap items-center gap-1 text-[13px] text-ink-muted">
      <Link to="/accueil" className="hover:text-brand-700 hover:underline">Accueil</Link>
      <ChevronRight size={14} />
      <span className="font-semibold text-ink">{label}</span>
    </nav>
  );
}

function Hero({ icon: Icon, eyebrow, title, intro, meta, children }: { icon: LucideIcon; eyebrow: string; title: string; intro?: string; meta?: string; children?: ReactNode }) {
  return (
    <section className="card relative overflow-hidden px-5 py-8 sm:px-8 sm:py-10">
      <div className="rainbow-bar absolute inset-x-0 top-0 h-1" />
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <span className="icon-tile h-14 w-14 rounded-2xl"><Icon size={26} strokeWidth={1.8} /></span>
        <div className="min-w-0 flex-1">
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="mt-1 text-[26px] font-black leading-tight text-ink sm:text-[34px]">{title}</h1>
          {intro && <p className="mt-3 max-w-3xl text-[15px] leading-7 text-ink-soft">{intro}</p>}
          {meta && <p className="mt-3 text-meta font-semibold text-ink-muted">{meta}</p>}
          {children && <div className="mt-5 flex flex-wrap gap-2">{children}</div>}
        </div>
      </div>
    </section>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card px-5 py-6 sm:px-8">
      <h2 className="text-[19px] font-black text-ink">{title}</h2>
      <div className="mt-3 space-y-2 text-[14.5px] leading-7 text-ink-soft">{children}</div>
    </section>
  );
}

function Bullets({ items, tone = 'brand' }: { items: string[]; tone?: 'brand' | 'muted' }) {
  return (
    <ul className="space-y-2">
      {items.map((item, i) => (
        <li key={i} className="flex gap-3">
          <span className={`mt-[11px] h-2 w-2 flex-none rounded-full ${tone === 'brand' ? 'bg-brand-500' : 'bg-ink-faint'}`} />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

type Sectioned = { title: string; intro: string; updated: string; badge: string; contact_title: string; contact_text: string; sections: Record<string, { title: string; items: readonly string[] }> };

function SectionedPolicy({ content, icon, label }: { content: Sectioned; icon: LucideIcon; label: string }) {
  usePageTitle(content.title);
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <Breadcrumb label={label} />
      <Hero icon={icon} eyebrow={content.badge} title={content.title} intro={content.intro} meta={content.updated} />
      {Object.entries(content.sections).map(([key, section]) => (
        <Section key={key} title={section.title}><Bullets items={[...section.items]} /></Section>
      ))}
      <Section title={content.contact_title}>
        <p>{content.contact_text}</p>
        <a className="inline-flex items-center gap-2 font-bold text-brand-700 hover:underline" href={`mailto:${PRIVACY_EMAIL}`}><Mail size={16} /> {PRIVACY_EMAIL}</a>
      </Section>
    </div>
  );
}

/* --------------------------------- Pages ---------------------------------- */

export function PrivacyPage() {
  const locale = useLocale();
  return <SectionedPolicy content={LEGAL_CONTENT[locale].privacy as unknown as Sectioned} icon={Lock} label="Confidentialité" />;
}

export function ChildSafetyPage() {
  const locale = useLocale();
  return <SectionedPolicy content={LEGAL_CONTENT[locale].child_safety as unknown as Sectioned} icon={ShieldCheck} label="Sécurité des enfants" />;
}

export function AccountDeletionPage() {
  const locale = useLocale();
  const c = LEGAL_CONTENT[locale].account_deletion as any;
  usePageTitle(c.title);
  const mailto = useMemo(() => {
    const e = c.email || {};
    const body = [e.greeting, '', e.request, '', e.email_phone, e.full_name, e.country, '', e.verify].filter((v) => v !== undefined).join('\n');
    return `mailto:${PRIVACY_EMAIL}?subject=${encodeURIComponent(c.email_subject)}&body=${encodeURIComponent(body)}`;
  }, [c]);
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <Breadcrumb label="Suppression de compte" />
      <Hero icon={Trash2} eyebrow={c.badge} title={c.title} intro={c.intro} meta={c.updated}>
        <Button icon={Mail} onClick={() => { window.location.href = mailto; }}>{c.email_button}</Button>
      </Hero>
      <Section title={c.submit_title}><p>{c.submit_text}</p></Section>
      <Section title={c.delete_title}><Bullets items={Object.values(c.delete_items || {}) as string[]} /></Section>
      <Section title={c.retain_title}><Bullets items={Object.values(c.retain_items || {}) as string[]} tone="muted" /></Section>
      <Section title={c.processing_title}>
        <p>{c.processing_text}</p>
        <p>{c.privacy_contact} : <a className="font-bold text-brand-700 hover:underline" href={`mailto:${PRIVACY_EMAIL}`}>{PRIVACY_EMAIL}</a></p>
      </Section>
    </div>
  );
}

/** Public guide, rendered from the Markdown files published under /docs. */
export function DocumentationPage() {
  const locale = useLocale();
  usePageTitle('Documentation');
  const [text, setText] = useState('');
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  useEffect(() => {
    const controller = new AbortController();
    const file = locale === 'en' ? '/docs/CELEONE_PUBLIC_GUIDE.en.md' : '/docs/CELEONE_PUBLIC_GUIDE.md';
    setState('loading');
    fetch(file, { signal: controller.signal })
      .then((r) => (r.ok ? r.text() : fetch('/docs/CELEONE_PUBLIC_GUIDE.md').then((f) => f.text())))
      .then((t) => { setText(t); setState('ready'); })
      .catch(() => !controller.signal.aborted && setState('error'));
    return () => controller.abort();
  }, [locale]);

  const blocks = useMemo(() => renderMarkdown(text), [text]);
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <Breadcrumb label="Documentation" />
      <Hero icon={BookOpen} eyebrow="Guide Cèlè One" title="Documentation de la plateforme" intro="Tout ce qu'il faut savoir sur Cèlè One : modules, fonctionnement, comptes, médias et communauté.">
        <Button to="/founder-pass" variant="ghost" icon={HeartHandshake}>Founder's Pass</Button>
        <Button to="/app/privacy" variant="ghost" icon={Lock}>Confidentialité</Button>
      </Hero>
      <article className="card px-5 py-6 sm:px-8">
        {state === 'loading' && <div className="space-y-3">{[0, 1, 2, 3].map((i) => <div key={i} className="h-4 animate-pulse rounded bg-surface-sunken" style={{ width: `${90 - i * 12}%` }} />)}</div>}
        {state === 'error' && <p className="text-ink-muted">La documentation est momentanément indisponible.</p>}
        {state === 'ready' && <div className="space-y-1">{blocks}</div>}
      </article>
    </div>
  );
}

function inline(text: string): ReactNode[] {
  // **bold** and [label](url)
  const parts = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g);
  return parts.map((part, i) => {
    if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={i} className="font-bold text-ink">{part.slice(2, -2)}</strong>;
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) return <a key={i} href={link[2]} className="font-semibold text-brand-700 hover:underline" target={link[2].startsWith('http') ? '_blank' : undefined} rel="noreferrer">{link[1]}</a>;
    return part;
  });
}

function renderMarkdown(raw: string): ReactNode[] {
  const out: ReactNode[] = [];
  (raw || '').split(/\r?\n/).forEach((line, i) => {
    const l = line.trim();
    if (!l) return out.push(<div key={i} className="h-2" />);
    if (l.startsWith('### ')) return out.push(<h3 key={i} className="pt-4 text-[17px] font-black text-ink">{inline(l.slice(4))}</h3>);
    if (l.startsWith('## ')) return out.push(<h2 key={i} className="border-t border-line pt-6 text-[21px] font-black text-ink first:border-0 first:pt-0">{inline(l.slice(3))}</h2>);
    if (l.startsWith('# ')) return out.push(<h1 key={i} className="text-[26px] font-black text-ink">{inline(l.slice(2))}</h1>);
    if (/^[-*] /.test(l)) return out.push(<div key={i} className="flex gap-3 pl-1 text-[14.5px] leading-7 text-ink-soft"><span className="mt-[11px] h-1.5 w-1.5 flex-none rounded-full bg-brand-500" /><span>{inline(l.slice(2))}</span></div>);
    if (/^\d+\. /.test(l)) return out.push(<p key={i} className="pl-1 text-[14.5px] leading-7 text-ink-soft">{inline(l)}</p>);
    return out.push(<p key={i} className="text-[14.5px] leading-7 text-ink-soft">{inline(l)}</p>);
  });
  return out;
}

function slugify(v: string) {
  return v.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-');
}

/** Channel (TV) creation request, stored for admin review. */
export function CreatorRequestPage() {
  usePageTitle('Demande de chaîne');
  const account = useApp((s) => s.account);
  const [displayName, setDisplayName] = useState('');
  const [channelName, setChannelName] = useState('');
  const [category, setCategory] = useState('TV');
  const [description, setDescription] = useState('');
  const [state, setState] = useState<'idle' | 'saving' | 'done' | 'error'>('idle');
  const [error, setError] = useState('');
  const slug = slugify(channelName || displayName);

  const submit = async () => {
    if (!account) return;
    if (!displayName.trim() || !slug) { setError('Le nom de la chaîne est requis.'); return; }
    setState('saving'); setError('');
    try {
      const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
      const uid = String((account as any).uid || (account as any).id || '');
      await api.put(`/v1/resources/channel_requests/${id}`, {
        data: { userId: uid, ownerId: uid, displayName: displayName.trim(), channelName: slug, description: description.trim(), category, status: 'pending', createdAtMs: Date.now(), source: 'web' },
      });
      setState('done');
    } catch (e: any) {
      setState('error'); setError(e?.message || "La demande n'a pas pu être envoyée.");
    }
  };

  const field = 'w-full rounded-xl border border-line bg-surface px-4 py-3 font-semibold text-ink outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-200';
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Breadcrumb label="Demande de chaîne" />
      <Hero icon={Clapperboard} eyebrow="Créateurs" title="Demander une chaîne TV" intro="Après validation, vous recevez votre clé de diffusion (RTMP) et votre page de direct sur Cèlè One." />
      <section className="card space-y-4 px-5 py-6 sm:px-8">
        {!account ? (
          <div className="rounded-xl border border-warning/40 bg-warning-50 p-4 text-[14px] font-semibold text-ink">
            Connectez-vous pour envoyer une demande. <Link to="/connexion" className="font-black text-brand-700 hover:underline">Se connecter</Link>
          </div>
        ) : state === 'done' ? (
          <div className="rounded-xl border border-brand-200 bg-brand-50 p-5 text-center">
            <p className="text-[18px] font-black text-ink">Demande envoyée</p>
            <p className="mt-1 text-ink-soft">Notre équipe va l'examiner. Vous serez notifié dans l'application.</p>
            <div className="mt-4"><Button to="/accueil">Revenir à l'accueil</Button></div>
          </div>
        ) : (
          <>
            <label className="block"><span className="mb-1.5 block text-[13px] font-black text-ink">Nom affiché</span><input className={field} value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Ex. : Cèlè One TV" maxLength={80} /></label>
            <label className="block"><span className="mb-1.5 block text-[13px] font-black text-ink">Nom dans l'adresse (facultatif)</span><input className={field} value={channelName} onChange={(e) => setChannelName(e.target.value)} placeholder="Ex. : cele-one" maxLength={60} />
              <span className="mt-1.5 block text-meta text-ink-muted">Adresse finale : <b className="text-ink">celeonetv.com/{slug || '…'}/live</b></span></label>
            <label className="block"><span className="mb-1.5 block text-[13px] font-black text-ink">Catégorie</span>
              <select className={field} value={category} onChange={(e) => setCategory(e.target.value)}>{['TV', 'Gospel', 'News', 'Entertainment', 'Education'].map((c) => <option key={c}>{c}</option>)}</select></label>
            <label className="block"><span className="mb-1.5 block text-[13px] font-black text-ink">Description</span><textarea className={`${field} min-h-[120px]`} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Décrivez votre chaîne…" maxLength={2000} /></label>
            {error && <p className="text-[13px] font-bold text-danger">{error}</p>}
            <Button onClick={submit} loading={state === 'saving'} loadingText="Envoi…" block>Envoyer la demande</Button>
          </>
        )}
      </section>
    </div>
  );
}

/** /donate: forwards to the official Founder's Pass checkout. */
export function DonatePage() {
  usePageTitle("Founder's Pass");
  useEffect(() => { const t = window.setTimeout(() => window.location.replace(FOUNDER_PASS_URL), 900); return () => window.clearTimeout(t); }, []);
  return (
    <div className="mx-auto max-w-xl space-y-4 py-6">
      <Hero icon={HeartHandshake} eyebrow="Paiement sécurisé" title="Ouverture du Founder's Pass" intro="Vous allez être redirigé vers la page officielle de paiement. Si rien ne se passe, utilisez le bouton ci-dessous.">
        <Button onClick={() => { window.location.href = FOUNDER_PASS_URL; }}>Ouvrir la page de paiement</Button>
      </Hero>
    </div>
  );
}
