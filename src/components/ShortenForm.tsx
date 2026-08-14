import { useState } from "react";
import type { ShortLink } from "../lib/store";
import { normalizeUrl } from "../lib/store";

interface Props {
  onCreate: (longUrl: string, alias?: string) => { link?: ShortLink; error?: string };
}

export default function ShortenForm({ onCreate }: Props) {
  const [url, setUrl] = useState("");
  const [alias, setAlias] = useState("");
  const [showAlias, setShowAlias] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const normalized = normalizeUrl(url);
    if (!normalized) {
      setError("Please enter a valid URL (e.g. https://example.com/page)");
      return;
    }
    setLoading(true);
    // Simulate REST API latency: POST /api/links
    setTimeout(() => {
      const res = onCreate(normalized, showAlias && alias ? alias.trim() : undefined);
      setLoading(false);
      if (res.error) {
        setError(res.error);
      } else {
        setUrl("");
        setAlias("");
      }
    }, 350);
  };

  return (
    <form onSubmit={submit} className="w-full">
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <svg
            className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
            viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
            strokeLinecap="round" strokeLinejoin="round"
          >
            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
          </svg>
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Paste a long URL to shorten…"
            className="w-full rounded-xl border border-slate-200 bg-white py-3.5 pl-12 pr-4 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition hover:from-indigo-500 hover:to-violet-500 active:scale-[0.98] disabled:opacity-60"
        >
          {loading ? (
            <>
              <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
              </svg>
              Hashing…
            </>
          ) : (
            <>
              Shorten
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
              </svg>
            </>
          )}
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          onClick={() => setShowAlias((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 transition hover:text-indigo-800"
        >
          <svg className={`h-3.5 w-3.5 transition-transform ${showAlias ? "rotate-90" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
            <path d="m9 18 6-6-6-6" />
          </svg>
          Custom alias
        </button>
        {showAlias && (
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 shadow-sm">
            <span className="text-xs font-medium text-slate-400">sho.rt/</span>
            <input
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              placeholder="my-launch"
              className="w-32 bg-transparent text-xs font-medium text-slate-800 outline-none placeholder:text-slate-300"
            />
          </div>
        )}
      </div>

      {error && (
        <p className="mt-3 flex items-center gap-2 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600 ring-1 ring-rose-200">
          <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" /><path d="M12 8v4" /><path d="M12 16h.01" />
          </svg>
          {error}
        </p>
      )}
    </form>
  );
}
