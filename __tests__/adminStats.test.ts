import { demoStats, parseStats, shortDate, summarize } from '../src/lib/adminStats';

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
