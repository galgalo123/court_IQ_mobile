import type { Fixture } from '@/lib/api';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const HOME_AWAY_LABEL = { HOME: 'Home', AWAY: 'Away', NEUTRAL: 'Neutral' } as const;

// "Sat 12 Dec · 6:30 PM", in the phone's own time zone.
export function formatWhen(iso: string): string {
  const d = new Date(iso);
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} · ${formatTime(d)}`;
}

export function formatTime(d: Date): string {
  const h = d.getHours();
  const m = d.getMinutes().toString().padStart(2, '0');
  return `${h % 12 === 0 ? 12 : h % 12}:${m} ${h < 12 ? 'AM' : 'PM'}`;
}

export function formatDay(d: Date): string {
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function monthTitle(year: number, month: number): string {
  return `${MONTHS[month]} ${year}`;
}

// "W 74–68", "L 60–71" or "D 70–70". Null when there's no score yet.
export function resultLabel(f: Fixture): string | null {
  if (f.teamScore === null || f.opponentScore === null) return null;
  const letter = f.teamScore > f.opponentScore ? 'W' : f.teamScore < f.opponentScore ? 'L' : 'D';
  return `${letter} ${f.teamScore}–${f.opponentScore}`;
}

// "vs Ulinzi Warriors" at home, "at Ulinzi Warriors" away.
export function matchup(f: Fixture): string {
  return `${f.homeAway === 'AWAY' ? 'at' : 'vs'} ${f.opponent}`;
}

// "Good morning" / "Good afternoon" / "Good evening" by the phone's clock.
export function greeting(date = new Date()): string {
  const h = date.getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

// Wins, losses and average points from finished games.
export function seasonRecord(fixtures: Fixture[]) {
  const finals = fixtures.filter((f) => f.status === 'FINAL' && f.teamScore !== null && f.opponentScore !== null);
  const wins = finals.filter((f) => f.teamScore! > f.opponentScore!).length;
  const losses = finals.filter((f) => f.teamScore! < f.opponentScore!).length;
  const avgFor = finals.length ? finals.reduce((sum, f) => sum + f.teamScore!, 0) / finals.length : null;
  const draws = finals.length - wins - losses;
  // "5-2", or "5-2-1" once there's a draw, so every game played is counted.
  const text = draws > 0 ? `${wins}-${losses}-${draws}` : `${wins}-${losses}`;
  return { wins, losses, draws, played: finals.length, avgFor, text };
}

// Live games first, then upcoming by date. Finished and called-off games go to results, newest first.
export function splitFixtures(fixtures: Fixture[]) {
  const upcoming = fixtures
    .filter((f) => f.status === 'SCHEDULED' || f.status === 'LIVE' || f.status === 'POSTPONED')
    .sort((a, b) => {
      if (a.status === 'LIVE' && b.status !== 'LIVE') return -1;
      if (b.status === 'LIVE' && a.status !== 'LIVE') return 1;
      return a.startsAt.localeCompare(b.startsAt);
    });
  const results = fixtures
    .filter((f) => f.status === 'FINAL' || f.status === 'CANCELLED')
    .sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  return { upcoming, results };
}
