import { describe, expect, it } from '@jest/globals';

import { foulRecord, foulWarning, inPenalty, teamFoulCount } from '../fouls';

// FIBA foul rules, as used in the KBF league and KUSA.
describe('player fouls', () => {
  it('fouls a player out on the 5th foul of any type', () => {
    expect(foulRecord(['FOUL', 'FOUL', 'FOUL', 'FOUL']).out).toBeNull();
    expect(foulRecord(['FOUL', 'FOUL', 'FOUL', 'FOUL', 'FOUL']).out).toBe('FOULED_OUT');
    expect(foulRecord(['FOUL', 'FOUL', 'FOUL', 'FOUL', 'FOUL_T']).out).toBe('FOULED_OUT');
  });

  it('ejects on two technical or unsportsmanlike fouls, or one disqualifying foul', () => {
    expect(foulRecord(['FOUL_T']).out).toBeNull();
    expect(foulRecord(['FOUL_T', 'FOUL_T']).out).toBe('EJECTED');
    expect(foulRecord(['FOUL_U', 'FOUL', 'FOUL_U']).out).toBe('EJECTED');
    expect(foulRecord(['FOUL_T', 'FOUL_U']).out).toBe('EJECTED');
    expect(foulRecord(['FOUL_D']).out).toBe('EJECTED');
  });

  it('treats an ejection as more serious than fouling out', () => {
    expect(foulRecord(['FOUL', 'FOUL', 'FOUL', 'FOUL_T', 'FOUL_T']).out).toBe('EJECTED');
  });

  it('ignores other stats', () => {
    expect(foulRecord(['FG2_MADE', 'DREB', 'FOUL']).total).toBe(1);
  });
});

describe('team fouls', () => {
  const ev = (kind: string, period: number) => ({ kind, period });
  const log = [ev('FOUL', 1), ev('FOUL', 1), ev('FOUL_T', 1), ev('FG2_MADE', 1), ev('FOUL', 2), ev('FOUL', 4), ev('FOUL', 5), ev('FOUL_U', 6)];

  it('counts every foul type per quarter', () => {
    expect(teamFoulCount(log, 1)).toBe(3);
    expect(teamFoulCount(log, 2)).toBe(1);
  });

  it('counts overtime with the 4th quarter', () => {
    expect(teamFoulCount(log, 4)).toBe(3);
    expect(teamFoulCount(log, 5)).toBe(3);
  });

  it('puts the other team in the penalty after 4 team fouls', () => {
    expect(inPenalty(3)).toBe(false);
    expect(inPenalty(4)).toBe(true);
  });
});

describe('warnings for the recorder', () => {
  const r = (...kinds: string[]) => foulRecord(kinds);

  it('warns at 4 fouls, and severely on fouling out', () => {
    expect(foulWarning('#7', r('FOUL', 'FOUL', 'FOUL'), r('FOUL', 'FOUL', 'FOUL', 'FOUL'))).toMatchObject({ severe: false });
    const out = foulWarning('#7', r('FOUL', 'FOUL', 'FOUL', 'FOUL'), r('FOUL', 'FOUL', 'FOUL', 'FOUL', 'FOUL'));
    expect(out?.severe).toBe(true);
    expect(out?.text).toContain('fouled out');
  });

  it('warns after a first technical and names the reason for an ejection', () => {
    expect(foulWarning('#7', r(), r('FOUL_T'))?.text).toContain('ejection');
    expect(foulWarning('#7', r('FOUL_T'), r('FOUL_T', 'FOUL_U'))?.text).toContain('a technical and an unsportsmanlike foul');
  });

  it('stays quiet for ordinary fouls', () => {
    expect(foulWarning('#7', r('FOUL'), r('FOUL', 'FOUL'))).toBeNull();
  });
});
