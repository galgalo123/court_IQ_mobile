// Foul rules, following the FIBA Official Basketball Rules used in the KBF league and KUSA.
//
// - Every foul a player commits (personal, technical, unsportsmanlike or disqualifying) counts towards
//   their 5 fouls; on the 5th they must leave the game ("fouled out").
// - A player is ejected straight away by a disqualifying foul, or by 2 technical fouls,
//   2 unsportsmanlike fouls, or 1 of each.
// - Each of those fouls is also a team foul. From a team's 5th team foul in a quarter, the other team
//   shoots free throws ("penalty"). Fouls in overtime count as part of the 4th quarter.

export type FoulKind = 'FOUL' | 'FOUL_T' | 'FOUL_U' | 'FOUL_D';

export const FOUL_KINDS: FoulKind[] = ['FOUL', 'FOUL_T', 'FOUL_U', 'FOUL_D'];

export const FOUL_LIMIT = 5;
// A team with this many team fouls in the quarter puts the other team in the penalty on the next foul.
export const PENALTY_AFTER = 4;

export const FOUL_NAME: Record<FoulKind, string> = {
  FOUL: 'Personal foul',
  FOUL_T: 'Technical foul',
  FOUL_U: 'Unsportsmanlike foul',
  FOUL_D: 'Disqualifying foul',
};

export function isFoul(kind: string): kind is FoulKind {
  return (FOUL_KINDS as string[]).includes(kind);
}

export type FoulRecord = {
  total: number;
  technical: number;
  unsportsmanlike: number;
  disqualifying: number;
  // Why the player can't play on, if they can't.
  out: 'FOULED_OUT' | 'EJECTED' | null;
};

// Works out a player's fouls from a list of foul kinds in the order they happened.
export function foulRecord(kinds: string[]): FoulRecord {
  const r: FoulRecord = { total: 0, technical: 0, unsportsmanlike: 0, disqualifying: 0, out: null };
  for (const k of kinds) {
    if (!isFoul(k)) continue;
    r.total += 1;
    if (k === 'FOUL_T') r.technical += 1;
    if (k === 'FOUL_U') r.unsportsmanlike += 1;
    if (k === 'FOUL_D') r.disqualifying += 1;
  }
  if (r.disqualifying > 0 || r.technical + r.unsportsmanlike >= 2) r.out = 'EJECTED';
  else if (r.total >= FOUL_LIMIT) r.out = 'FOULED_OUT';
  return r;
}

// Team fouls are counted per quarter; overtime periods (5 and up) share the 4th quarter's count.
export function foulPeriod(period: number): number {
  return Math.min(period, 4);
}

export function teamFoulCount(events: { kind: string; period: number }[], period: number): number {
  const p = foulPeriod(period);
  return events.filter((e) => isFoul(e.kind) && foulPeriod(e.period) === p).length;
}

export function inPenalty(teamFouls: number): boolean {
  return teamFouls >= PENALTY_AFTER;
}

// The warning to show right after a foul is recorded, or null when there's nothing to say.
export function foulWarning(name: string, before: FoulRecord, after: FoulRecord): { text: string; severe: boolean } | null {
  if (after.out === 'EJECTED' && before.out !== 'EJECTED') {
    const why =
      after.disqualifying > 0
        ? 'disqualifying foul'
        : after.technical >= 2
          ? '2 technical fouls'
          : after.unsportsmanlike >= 2
            ? '2 unsportsmanlike fouls'
            : 'a technical and an unsportsmanlike foul';
    return { text: `${name} is ejected (${why}). Substitute them.`, severe: true };
  }
  if (after.out === 'FOULED_OUT' && before.out === null) return { text: `${name} has fouled out (5 fouls). Substitute them.`, severe: true };
  if (after.out === null && after.total === FOUL_LIMIT - 1 && before.total < FOUL_LIMIT - 1) {
    return { text: `${name} has 4 fouls. One more and they foul out.`, severe: false };
  }
  if (after.out === null && after.technical + after.unsportsmanlike === 1 && before.technical + before.unsportsmanlike === 0) {
    return { text: `${name}: one more technical or unsportsmanlike foul is an ejection.`, severe: false };
  }
  return null;
}
