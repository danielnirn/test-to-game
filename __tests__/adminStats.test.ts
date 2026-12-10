import { demoExtras, demoStats, parseExtras, parseStats, shortDate, summarize } from '../src/lib/adminStats';

const { readFileSync } = require('fs') as { readFileSync(path: string, encoding: 'utf8'): string };

describe('admin stats', () => {
  it('reads rows as Postgres returns them, numeric as text and missing as 0', () => {
    const [d] = parseStats([{ day: '2026-12-08', signups: 3, made_game: 2, tests: 4, games: 5, chats: 11, attempts: 6, feedback: 1, rating_sum: 5, paid: 1, revenue: '19.00' }]);
    expect(d).toEqual({ day: '2026-12-08', signups: 3, madeGame: 2, tests: 4, games: 5, chats: 11, attempts: 6, feedback: 1, ratingSum: 5, paid: 1, revenue: 19 });
    expect(parseStats([{ day: '2026-12-08' }])[0].chats).toBe(0);
    expect(parseStats(null)).toEqual([]);
  });

  it('adds the days up into totals and rates', () => {
    const days = parseStats([
      { day: '2026-12-07', signups: 10, made_game: 4, games: 4, chats: 9, feedback: 1, rating_sum: 5, paid: 1, revenue: '9.00' },
      { day: '2026-12-08', signups: 6, made_game: 4, games: 2, chats: 5, feedback: 2, rating_sum: 8, paid: 1, revenue: '19.00' },
    ]);
    const t = summarize(days);
    expect(t.signups).toBe(16);
    expect(t.madeGame).toBe(8);
    expect(t.madeGamePct).toBe(50);
    expect(t.chatsPerGame).toBe(2.3);
    expect(t.avgRating).toBe(4.3);
    expect(t.paid).toBe(2);
    expect(t.revenue).toBe(28);
  });

  it('has no rates to show for a quiet period', () => {
    const t = summarize(parseStats([{ day: '2026-12-08' }]));
    expect(t.madeGamePct).toBeNull();
    expect(t.chatsPerGame).toBeNull();
    expect(t.avgRating).toBeNull();
  });

  it('writes dates short, day first', () => {
    expect(shortDate('2026-12-08')).toBe('8.12');
  });

  it('makes one demo day per day of the period, ending today', () => {
    const days = demoStats(30, new Date(2026, 11, 8));
    expect(days).toHaveLength(30);
    expect(days[29].day).toBe('2026-12-08');
    expect(days[0].day).toBe('2026-11-09');
    for (const d of days) expect(d.madeGame).toBeLessThanOrEqual(d.signups);
  });

  it('lets only admins read the numbers', () => {
    const sql = readFileSync('supabase/migrations/0011_admin_stats.sql', 'utf8');
    expect(sql).toMatch(/security definer/);
    expect(sql).toMatch(/if not exists \(select 1 from public\.admins a where a\.user_id = auth\.uid\(\)\)/);
    expect(sql).toMatch(/revoke all on public\.admins from anon, authenticated/);
    expect(sql).toMatch(/revoke execute on function public\.admin_stats\(int\) from public, anon/);
  });
});

describe('admin extras', () => {
  it('reads the JSON from admin_extras', () => {
    const e = parseExtras({
      daily: [{ day: '2026-12-08', opens: 5, suggested: 2 }],
      library: { parents: 9, buyers: 1, out_of_games: 3 },
      top: [{ game_id: 'builtin-math', title: null, opens: 7 }, { game_id: 'a1', title: 'שברים', opens: 2 }],
      feedback: [{ rating: 5, text: 'תודה', created_at: '2026-12-08T09:30:00Z' }],
    });
    expect(e.daily).toEqual([{ day: '2026-12-08', opens: 5, suggested: 2 }]);
    expect(e.library).toEqual({ parents: 9, buyers: 1, outOfGames: 3 });
    expect(e.top[0]).toEqual({ gameId: 'builtin-math', title: null, opens: 7 });
    expect(e.feedback[0]).toEqual({ rating: 5, text: 'תודה', createdAt: '2026-12-08T09:30:00Z' });
  });

  it('copes with nothing at all', () => {
    expect(parseExtras(null)).toEqual({ daily: [], library: { parents: 0, buyers: 0, outOfGames: 0 }, top: [], feedback: [] });
  });

  it('gives demo mode one feedback per demo day that has one, newest first', () => {
    const days = demoStats(30, new Date(2026, 11, 8));
    const e = demoExtras(days);
    expect(e.daily).toHaveLength(30);
    expect(e.feedback).toHaveLength(days.filter((d) => d.feedback).length);
    const dates = e.feedback.map((f) => f.createdAt);
    expect([...dates].sort().reverse()).toEqual(dates);
  });

  it('counts only other parents\' games, for admins only', () => {
    const sql = readFileSync('supabase/migrations/0012_library_plays.sql', 'utf8');
    expect(sql).toMatch(/t\.owner_id = auth\.uid\(\)/);
    expect(sql).toMatch(/if not exists \(select 1 from public\.admins a where a\.user_id = auth\.uid\(\)\)/);
    expect(sql).toMatch(/revoke execute on function public\.admin_extras\(int\) from public, anon/);
  });
});
