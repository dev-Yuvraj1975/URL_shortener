import { useCallback, useEffect, useMemo, useState } from "react";
import type { CacheStats, ShortLink } from "./lib/store";
import {
  createLink,
  loadCacheStats,
  loadLinks,
  recordClick,
  saveLinks,
  seedDemoData,
} from "./lib/store";
import ShortenForm from "./components/ShortenForm";
import LinkCard from "./components/LinkCard";
import QRModal from "./components/QRModal";
import Analytics from "./components/Analytics";
import RedirectPage from "./components/RedirectPage";

type Tab = "links" | "analytics";

function useHashRoute(): string {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const fn = () => setHash(window.location.hash);
    window.addEventListener("hashchange", fn);
    return () => window.removeEventListener("hashchange", fn);
  }, []);
  return hash;
}

export default function App() {
  const [links, setLinks] = useState<ShortLink[]>(() => {
    const stored = loadLinks();
    return stored.length ? stored : seedDemoData();
  });
  const [cacheStats, setCacheStats] = useState<CacheStats>(() => loadCacheStats());
  const [tab, setTab] = useState<Tab>("links");
  const [qrLink, setQrLink] = useState<ShortLink | null>(null);
  const [lastCreated, setLastCreated] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const hash = useHashRoute();
  const redirectMatch = hash.match(/^#\/r\/([a-zA-Z0-9_-]+)/);

  const persist = useCallback((next: ShortLink[]) => {
    setLinks(next);
    saveLinks(next);
  }, []);

  const handleCreate = useCallback(
    (longUrl: string, alias?: string) => {
      const res = createLink(links, longUrl, alias);
      if (res.error) return { error: res.error };
      if (res.link) {
        if (!res.existing) persist([res.link, ...links]);
        setLastCreated(res.link.code);
        setTab("links");
      }
      return { link: res.link };
    },
    [links, persist]
  );

  const handleDelete = useCallback(
    (code: string) => persist(links.filter((l) => l.code !== code)),
    [links, persist]
  );

  const handleResolve = useCallback(
    (code: string): boolean => {
      const link = links.find((l) => l.code === code);
      if (!link) return false;
      const evt = recordClick(link);
      persist(links.map((l) => (l.code === code ? { ...l, clicks: [...l.clicks, evt] } : l)));
      setCacheStats(loadCacheStats());
      return evt.cacheHit;
    },
    [links, persist]
  );

  const visit = (code: string) => {
    window.location.hash = `#/r/${code}`;
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const sorted = [...links].sort((a, b) => b.createdAt - a.createdAt);
    if (!q) return sorted;
    return sorted.filter(
      (l) => l.code.toLowerCase().includes(q) || l.longUrl.toLowerCase().includes(q)
    );
  }, [links, search]);

  const totalClicks = useMemo(
    () => links.reduce((n, l) => n + l.clicks.length, 0),
    [links]
  );

  // -- Redirect route ---------------------------------------------------------
  if (redirectMatch) {
    const code = redirectMatch[1];
    return (
      <RedirectPage
        code={code}
        link={links.find((l) => l.code === code)}
        onResolve={handleResolve}
        onDone={() => {
          window.location.hash = "";
        }}
      />
    );
  }

  // -- Main app ---------------------------------------------------------------
  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 shadow-md shadow-indigo-200">
              <svg className="h-5 w-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
              </svg>
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900">sho.rt</h1>
              <p className="text-[10px] font-medium uppercase tracking-widest text-slate-400">
                URL Shortener
              </p>
            </div>
          </div>
          <div className="hidden items-center gap-4 text-[11px] font-medium text-slate-400 sm:flex">
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              API healthy
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
              Redis connected
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
              Postgres 16
            </span>
          </div>
        </div>
      </header>

      {/* Hero + form */}
      <section className="border-b border-slate-200 bg-gradient-to-b from-white to-slate-50">
        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Long links,{" "}
              <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
                short & smart.
              </span>
            </h2>
            <p className="mt-3 text-sm text-slate-500">
              Deterministic FNV-1a → base62 hashing, custom aliases, QR codes and
              Redis-cached redirects with full click analytics.
            </p>
          </div>
          <div className="mx-auto mt-8 max-w-2xl">
            <ShortenForm onCreate={handleCreate} />
          </div>
        </div>
      </section>

      {/* Body */}
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        {/* Tabs */}
        <div className="mb-6 flex items-center justify-between gap-3">
          <div className="flex rounded-xl bg-slate-200/60 p-1">
            {(
              [
                ["links", `Links (${links.length})`],
                ["analytics", "Analytics"],
              ] as [Tab, string][]
            ).map(([t, label]) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
                  tab === t
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "links" && (
            <div className="relative">
              <svg className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
              </svg>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search links…"
                className="w-40 rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100 sm:w-56"
              />
            </div>
          )}
        </div>

        {tab === "links" ? (
          <div className="space-y-3">
            {filtered.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <p className="text-sm font-medium text-slate-500">
                  {search ? "No links match your search." : "No links yet — shorten one above!"}
                </p>
              </div>
            )}
            {filtered.map((l) => (
              <LinkCard
                key={l.code}
                link={l}
                justCreated={l.code === lastCreated}
                onShowQR={setQrLink}
                onDelete={handleDelete}
                onVisit={visit}
              />
            ))}
            {filtered.length > 0 && (
              <p className="pt-2 text-center text-[11px] text-slate-400">
                {totalClicks.toLocaleString()} total redirects served · click a short link to
                test the redirect flow
              </p>
            )}
          </div>
        ) : (
          <Analytics links={links} cacheStats={cacheStats} />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-[11px] text-slate-400 sm:px-6">
          <span>
            Built with React · Node.js · Express · PostgreSQL · Redis · REST APIs
          </span>
          <span className="font-mono">POST /api/links · GET /:code · GET /api/stats</span>
        </div>
      </footer>

      {qrLink && <QRModal link={qrLink} onClose={() => setQrLink(null)} />}
    </div>
  );
}
