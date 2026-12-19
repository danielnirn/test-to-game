/** The owner's dashboard: one row per day from `admin_stats`, and what it adds up to. */

export interface DayStats {
  /** YYYY-MM-DD, Israel time. */
  day: string;
  signups: number;
  /** Of that day's sign-ups, how many have made a game since. */
  madeGame: number;
  /** Games saved that day. */
  tests: number;
  /** Game builds taken from the daily budget. */
  games: number;
  chats: number;
  attempts: number;
  feedback: number;
  ratingSum: number;
  paid: number;
  revenue: number;
}

export const PERIODS = [7, 30, 90] as const;

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

/** Rows as Postgres returns them (numeric comes back as a string). */
export function parseStats(rows: Record<string, unknown>[] | null): DayStats[] {
  return (rows ?? []).map((r) => ({
    day: String(r.day),
    signups: num(r.signups),
    madeGame: num(r.made_game),
    tests: num(r.tests),
    games: num(r.games),
    chats: num(r.chats),
    attempts: num(r.attempts),
    feedback: num(r.feedback),
    ratingSum: num(r.rating_sum),
    paid: num(r.paid),
    revenue: num(r.revenue),
  }));
}

export interface Totals {
  signups: number;
  madeGame: number;
  /** Share of sign-ups who made a game, 0-100, or null with no sign-ups. */
  madeGamePct: number | null;
  tests: number;
  games: number;
  chats: number;
  /** Chat turns per game built, or null with no builds. */
  chatsPerGame: number | null;
  attempts: number;
  feedback: number;
  /** Average stars, or null with no feedback. */
  avgRating: number | null;
  paid: number;
  revenue: number;
}

export function summarize(days: DayStats[]): Totals {
  const sum = (k: keyof Omit<DayStats, 'day'>) => days.reduce((s, d) => s + d[k], 0);
  const signups = sum('signups');
  const madeGame = sum('madeGame');
  const games = sum('games');
  const chats = sum('chats');
  const feedback = sum('feedback');
  return {
    signups,
    madeGame,
    madeGamePct: signups ? Math.round((madeGame / signups) * 100) : null,
    tests: sum('tests'),
    games,
    chats,
    chatsPerGame: games ? Math.round((chats / games) * 10) / 10 : null,
    attempts: sum('attempts'),
    feedback,
    avgRating: feedback ? Math.round((sum('ratingSum') / feedback) * 10) / 10 : null,
    paid: sum('paid'),
    revenue: Math.round(sum('revenue') * 100) / 100,
  };
}

/** "8.12" for 2026-12-08: short enough for under a chart. */
export function shortDate(day: string): string {
  const [, m, d] = day.split('-');
  return `${Number(d)}.${Number(m)}`;
}

/** Made-up but plausible numbers for demo mode, the same every time for the same day. */
export function demoStats(days: number, today = new Date()): DayStats[] {
  const out: DayStats[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate() - i));
    const seed = date.getUTCDate() + date.getUTCMonth() * 31;
    const wave = (n: number, spread: number) => n + Math.floor(((Math.sin(seed * 12.9898 + spread * 78.233) * 43758.5453) % 1 + 1) % 1 * (spread + 1));
    const signups = wave(2, 6);
    const madeGame = Math.min(signups, Math.round(signups * 0.5) + (seed % 2));
    const games = wave(3, 9);
    const feedback = seed % 3 === 0 ? 1 : 0;
    const paid = seed % 5 === 0 ? 1 : 0;
    out.push({
      day: date.toISOString().slice(0, 10),
      signups,
      madeGame,
      tests: Math.max(0, games - (seed % 2)),
      games,
      chats: games * 2 + (seed % 4),
      attempts: wave(1, 12),
      feedback,
      ratingSum: feedback * (4 + (seed % 2)),
      paid,
      revenue: paid ? 19 : 0,
    });
  }
  return out;
}

/** What `admin_extras` adds: library use, its most opened games, and every feedback's words. */
export interface Extras {
  daily: { day: string; opens: number; suggested: number }[];
  library: { parents: number; buyers: number; outOfGames: number };
  top: { gameId: string; title: string | null; opens: number }[];
  feedback: { rating: number; text: string; createdAt: string }[];
}

type Json = Record<string, unknown>;
const list = (v: unknown): Json[] => (Array.isArray(v) ? (v as Json[]) : []);

export function parseExtras(raw: unknown): Extras {
  const r = (raw ?? {}) as Json;
  const lib = (r.library ?? {}) as Json;
  return {
    daily: list(r.daily).map((d) => ({ day: String(d.day), opens: num(d.opens), suggested: num(d.suggested) })),
    library: { parents: num(lib.parents), buyers: num(lib.buyers), outOfGames: num(lib.out_of_games) },
    top: list(r.top).map((g) => ({ gameId: String(g.game_id), title: typeof g.title === 'string' ? g.title : null, opens: num(g.opens) })),
    feedback: list(r.feedback).map((f) => ({ rating: num(f.rating), text: String(f.text ?? ''), createdAt: String(f.created_at) })),
  };
}

/** Demo-mode extras that line up with `demoStats` for the same days. */
export function demoExtras(days: DayStats[]): Extras {
  const texts = ['הילדה ביקשה לשחק שוב, תודה', 'היה קצת קשה לכיתה ב׳', '', 'מעולה לפני מבחן בחשבון'];
  return {
    daily: days.map((d) => ({ day: d.day, opens: d.attempts + 2, suggested: d.signups % 3 })),
    library: { parents: Math.round(days.length * 1.5), buyers: Math.round(days.length / 10), outOfGames: Math.round(days.length / 4) },
    top: [
      { gameId: 'builtin-math', title: null, opens: days.length * 2 },
      { gameId: 'demo-2', title: 'שברים פשוטים לכיתה ד׳', opens: days.length },
    ],
    feedback: days
      .filter((d) => d.feedback)
      .reverse()
      .map((d, i) => ({ rating: Math.round(d.ratingSum / d.feedback), text: texts[i % texts.length], createdAt: `${d.day}T09:30:00Z` })),
  };
}

/** What `admin_visits` adds: how new guests move on, and screen visits. */
export interface Visits {
  daily: { day: string; guests: number; guestsMadeGame: number; guestsSignedUp: number; visitors: number; views: number }[];
  pages: { page: string; views: number; visitors: number }[];
}

/** How each screen is named on the dashboard. */
export const PAGE_LABELS: Record<string, string> = {
  new: 'משחק חדש',
  library: 'מאגר מוכן',
  mine: 'המשחקים שלי',
  login: 'התחברות',
  shop: 'חבילות',
  play: 'משחק (הורה)',
  kid: 'קישור לילד',
};

export function parseVisits(raw: unknown): Visits {
  const r = (raw ?? {}) as Json;
  return {
    daily: list(r.daily).map((d) => ({
      day: String(d.day),
      guests: num(d.guests),
      guestsMadeGame: num(d.guests_made_game),
      guestsSignedUp: num(d.guests_signed_up),
      visitors: num(d.visitors),
      views: num(d.views),
    })),
    pages: list(r.pages).map((p) => ({ page: String(p.page), views: num(p.views), visitors: num(p.visitors) })),
  };
}

/** Guest and visit totals for the period, with rates as 0-100 or null when there is nothing to divide. */
export function summarizeVisits(v: Visits) {
  const sum = (k: Exclude<keyof Visits['daily'][number], 'day'>) => v.daily.reduce((s, d) => s + d[k], 0);
  const guests = sum('guests');
  const pct = (n: number) => (guests ? Math.round((n / guests) * 100) : null);
  const views = sum('views');
  const visitors = sum('visitors');
  return {
    guests,
    guestsMadeGame: sum('guestsMadeGame'),
    madeGamePct: pct(sum('guestsMadeGame')),
    guestsSignedUp: sum('guestsSignedUp'),
    signedUpPct: pct(sum('guestsSignedUp')),
    views,
    /** Visitors per day, on average over the days of the period. */
    avgVisitors: v.daily.length ? Math.round(visitors / v.daily.length) : 0,
  };
}

/** Demo-mode visits that line up with `demoStats` for the same days. */
export function demoVisits(days: DayStats[]): Visits {
  const daily = days.map((d) => {
    const guests = d.signups * 3;
    return { day: d.day, guests, guestsMadeGame: Math.round(guests / 3), guestsSignedUp: d.signups, visitors: guests + d.signups * 2, views: guests * 4 };
  });
  const views = daily.reduce((s, d) => s + d.views, 0);
  const pages = (['new', 'library', 'mine', 'play', 'kid', 'login', 'shop'] as const).map((page, i) => ({
    page,
    views: Math.round(views / (i + 2)),
    visitors: page === 'kid' ? 0 : Math.round(views / (i + 2) / 3),
  }));
  return { daily, pages };
}
