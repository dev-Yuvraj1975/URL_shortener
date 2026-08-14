// ---------------------------------------------------------------------------
// Data layer — simulates the PostgreSQL + Redis backend from the original
// stack, persisted in localStorage so the demo is fully self-contained.
// ---------------------------------------------------------------------------

export interface ClickEvent {
  ts: number; // epoch ms
  referrer: string;
  device: "Desktop" | "Mobile" | "Tablet";
  cacheHit: boolean;
}

export interface ShortLink {
  code: string;
  longUrl: string;
  createdAt: number;
  isCustom: boolean;
  clicks: ClickEvent[];
}

export interface CacheStats {
  hits: number;
  misses: number;
}

const LINKS_KEY = "urlshort:links";
const CACHE_KEY = "urlshort:cache-stats";

// -- Hashing ----------------------------------------------------------------
// FNV-1a hash of (url + salt), encoded base62 → deterministic-ish short code,
// re-salted on collision. Mirrors the hashing approach in the real service.
const B62 = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

function fnv1a(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function toBase62(n: number, len = 7): string {
  let out = "";
  let v = n;
  while (out.length < len) {
    out = B62[v % 62] + out;
    v = Math.floor(v / 62) + out.charCodeAt(0); // mix so short numbers still fill
  }
  return out.slice(0, len);
}

export function hashUrl(url: string, salt = 0): string {
  return toBase62(fnv1a(url + (salt ? `#${salt}` : "")));
}

// -- Persistence --------------------------------------------------------------
export function loadLinks(): ShortLink[] {
  try {
    const raw = localStorage.getItem(LINKS_KEY);
    return raw ? (JSON.parse(raw) as ShortLink[]) : [];
  } catch {
    return [];
  }
}

export function saveLinks(links: ShortLink[]): void {
  localStorage.setItem(LINKS_KEY, JSON.stringify(links));
}

export function loadCacheStats(): CacheStats {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as CacheStats) : { hits: 0, misses: 0 };
  } catch {
    return { hits: 0, misses: 0 };
  }
}

export function saveCacheStats(stats: CacheStats): void {
  localStorage.setItem(CACHE_KEY, JSON.stringify(stats));
}

// -- Validation ----------------------------------------------------------------
export function normalizeUrl(input: string): string | null {
  let v = input.trim();
  if (!v) return null;
  if (!/^https?:\/\//i.test(v)) v = "https://" + v;
  try {
    const u = new URL(v);
    if (!u.hostname.includes(".")) return null;
    return u.toString();
  } catch {
    return null;
  }
}

export const ALIAS_RE = /^[a-zA-Z0-9_-]{3,24}$/;

// -- Creation ------------------------------------------------------------------
export function createLink(
  links: ShortLink[],
  longUrl: string,
  customAlias?: string
): { link?: ShortLink; error?: string; existing?: boolean } {
  if (customAlias) {
    if (!ALIAS_RE.test(customAlias))
      return { error: "Alias must be 3–24 chars: letters, numbers, - or _" };
    if (links.some((l) => l.code === customAlias))
      return { error: `Alias "${customAlias}" is already taken` };
    return {
      link: {
        code: customAlias,
        longUrl,
        createdAt: Date.now(),
        isCustom: true,
        clicks: [],
      },
    };
  }

  // Deduplicate: same URL → same short link (like a UNIQUE constraint).
  const dupe = links.find((l) => l.longUrl === longUrl && !l.isCustom);
  if (dupe) return { link: dupe, existing: true };

  // Hash with collision re-salting.
  let salt = 0;
  let code = hashUrl(longUrl);
  while (links.some((l) => l.code === code)) {
    salt++;
    code = hashUrl(longUrl, salt);
  }
  return {
    link: { code, longUrl, createdAt: Date.now(), isCustom: false, clicks: [] },
  };
}

// -- Redirect / click simulation -------------------------------------------------
// In-memory "Redis" — first lookup in a session is a miss (DB read), later
// lookups are hits, imitating cache-aside with a warm cache.
const hotCache = new Set<string>();

export function recordClick(link: ShortLink): ClickEvent {
  const cacheHit = hotCache.has(link.code);
  hotCache.add(link.code);

  const stats = loadCacheStats();
  if (cacheHit) stats.hits++;
  else stats.misses++;
  saveCacheStats(stats);

  const w = window.innerWidth;
  const device: ClickEvent["device"] =
    w < 640 ? "Mobile" : w < 1024 ? "Tablet" : "Desktop";

  return {
    ts: Date.now(),
    referrer: document.referrer || "Direct",
    device,
    cacheHit,
  };
}

// -- Demo seed -------------------------------------------------------------------
export function seedDemoData(): ShortLink[] {
  const now = Date.now();
  const day = 86400000;
  const mk = (
    longUrl: string,
    code: string,
    isCustom: boolean,
    ageDays: number,
    clickCount: number
  ): ShortLink => {
    const clicks: ClickEvent[] = [];
    for (let i = 0; i < clickCount; i++) {
      const ts = now - Math.floor(Math.random() * ageDays * day);
      const r = Math.random();
      clicks.push({
        ts,
        referrer:
          r < 0.35 ? "twitter.com" : r < 0.55 ? "linkedin.com" : r < 0.7 ? "news.ycombinator.com" : "Direct",
        device: r < 0.5 ? "Mobile" : r < 0.85 ? "Desktop" : "Tablet",
        cacheHit: Math.random() < 0.78,
      });
    }
    clicks.sort((a, b) => a.ts - b.ts);
    return { code, longUrl, createdAt: now - ageDays * day, isCustom, clicks };
  };

  const links = [
    mk("https://github.com/vercel/next.js/releases/tag/v15.0.0", hashUrl("https://github.com/vercel/next.js/releases/tag/v15.0.0"), false, 6, 148),
    mk("https://developer.mozilla.org/en-US/docs/Web/API/URL_Pattern_API", "mdn-urls", true, 4, 87),
    mk("https://redis.io/docs/latest/develop/use/patterns/", "redis-docs", true, 3, 52),
    mk("https://www.postgresql.org/docs/current/indexes-types.html", hashUrl("https://www.postgresql.org/docs/current/indexes-types.html"), false, 2, 31),
  ];
  const stats = { hits: 0, misses: 0 };
  links.forEach((l) =>
    l.clicks.forEach((c) => (c.cacheHit ? stats.hits++ : stats.misses++))
  );
  saveLinks(links);
  saveCacheStats(stats);
  return links;
}

// -- Helpers ------------------------------------------------------------------
export function shortUrlFor(code: string): string {
  return `${window.location.origin}${window.location.pathname}#/r/${code}`;
}

export function displayShortUrl(code: string): string {
  return `sho.rt/${code}`;
}
