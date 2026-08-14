import { useEffect, useState } from "react";
import type { ShortLink } from "../lib/store";
import { displayShortUrl } from "../lib/store";

interface Props {
  code: string;
  link: ShortLink | undefined;
  onResolve: (code: string) => boolean; // returns cacheHit
  onDone: () => void;
}

type Step = "lookup" | "resolved" | "notfound";

export default function RedirectPage({ code, link, onResolve, onDone }: Props) {
  const [step, setStep] = useState<Step>("lookup");
  const [cacheHit, setCacheHit] = useState(false);

  useEffect(() => {
    if (!link) {
      const t = setTimeout(() => setStep("notfound"), 500);
      return () => clearTimeout(t);
    }
    // Simulate lookup latency: Redis ≈ fast, DB fallback ≈ slower.
    const t1 = setTimeout(() => {
      const hit = onResolve(code);
      setCacheHit(hit);
      setStep("resolved");
    }, 700);
    return () => clearTimeout(t1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  useEffect(() => {
    if (step !== "resolved" || !link) return;
    const t = setTimeout(() => {
      window.open(link.longUrl, "_blank", "noopener");
      onDone();
    }, 1100);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 p-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center shadow-2xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-900/50">
          {step === "notfound" ? (
            <svg className="h-7 w-7 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" /><path d="m15 9-6 6" /><path d="m9 9 6 6" />
            </svg>
          ) : (
            <svg className={`h-7 w-7 text-white ${step === "lookup" ? "animate-pulse" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
            </svg>
          )}
        </div>

        <p className="mt-5 font-mono text-sm text-indigo-400">{displayShortUrl(code)}</p>

        {step === "lookup" && (
          <>
            <h2 className="mt-2 text-lg font-semibold text-white">Resolving…</h2>
            <div className="mt-5 space-y-2 text-left font-mono text-[11px]">
              <p className="text-slate-400">
                <span className="text-emerald-400">→</span> GET /api/links/{code}
              </p>
              <p className="animate-pulse text-slate-500">checking Redis cache…</p>
            </div>
          </>
        )}

        {step === "resolved" && link && (
          <>
            <h2 className="mt-2 text-lg font-semibold text-white">Redirecting you now</h2>
            <div className="mt-5 space-y-2 text-left font-mono text-[11px]">
              <p className="text-slate-400">
                <span className="text-emerald-400">→</span> GET /api/links/{code}
              </p>
              {cacheHit ? (
                <p className="text-emerald-400">✓ Redis HIT (4ms) — skipping database</p>
              ) : (
                <>
                  <p className="text-amber-400">✗ Redis MISS — querying PostgreSQL (38ms)</p>
                  <p className="text-slate-500">SET cache:{code} EX 86400</p>
                </>
              )}
              <p className="text-slate-400">✓ click event logged · 302 Found</p>
            </div>
            <p className="mt-5 truncate rounded-lg bg-slate-800 px-3 py-2 text-xs text-slate-300" title={link.longUrl}>
              {link.longUrl}
            </p>
          </>
        )}

        {step === "notfound" && (
          <>
            <h2 className="mt-2 text-lg font-semibold text-white">404 — Link not found</h2>
            <p className="mt-2 text-xs text-slate-400">
              This short code doesn't exist or has been deleted.
            </p>
          </>
        )}

        <button
          onClick={onDone}
          className="mt-6 w-full rounded-xl bg-slate-800 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
        >
          ← Back to dashboard
        </button>
      </div>
    </div>
  );
}
