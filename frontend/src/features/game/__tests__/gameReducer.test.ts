import { describe, expect, it } from '@jest/globals';

import { createGame, gameReducer } from '../gameReducer';
import { playerLine, teamPoints } from '../stats';
import { oppId, type GameAction, type GameState, type Player } from '../types';

// The live game logic: everything the recorder taps goes through this reducer.
let n = 0;
const newId = () => `id-${++n}`;
const T0 = 1_000_000;

const roster: Player[] = [1, 2, 3, 4, 5, 6].map((i) => ({ id: String(i), jersey: i * 2, name: `Player ${i}`, position: 'POINT_GUARD' }));
const opp: Player[] = [4, 7, 11, 15, 23, 30].map((j) => ({ id: oppId(j), jersey: j, name: '', position: '' }));

function start(): GameState {
  return createGame({ fixtureId: 1, roster, starters: ['1', '2', '3', '4', '5'], oppRoster: opp, oppStarters: opp.slice(0, 5).map((p) => p.id) }, newId);
}

function run(state: GameState, ...actions: GameAction[]) {
  return actions.reduce(gameReducer, state);
}

const at = (ms: number) => ({ id: newId(), nowMs: T0 + ms });

describe('starting a game', () => {
  it('records both starting fives as substitutions so the server can work out minutes', () => {
    const g = start();
    expect(g.onCourt).toEqual(['1', '2', '3', '4', '5']);
    expect(g.outbox.filter((e) => e.type === 'SUB')).toHaveLength(10);
    expect(g.outbox.filter((e) => e.team === 'OPP').map((e) => e.playerId)).toEqual([4, 7, 11, 15, 23]);
  });
});

describe('recording stats', () => {
  it('scores a basket for the selected player and asks who assisted', () => {
    let g = run(start(), { type: 'SELECT_PLAYER', playerId: '1' }, { type: 'RECORD', kind: 'FG3_MADE', team: 'us', ...at(0) });
    expect(teamPoints(g.events, 'us')).toBe(3);
    expect(g.pendingAssistEventId).not.toBeNull();
    g = run(g, { type: 'ASSIGN_ASSIST', playerId: '2', ...at(0) });
    expect(playerLine(g.events, '2', g.minutesSeconds).ast).toBe(1);
    expect(g.outbox.some((e) => e.type === 'ASSIST' && e.playerId === 2)).toBe(true);
  });

  it('never asks for an assist on a free throw', () => {
    const g = run(start(), { type: 'SELECT_PLAYER', playerId: '1' }, { type: 'RECORD', kind: 'FT_MADE', team: 'us', ...at(0) });
    expect(g.pendingAssistEventId).toBeNull();
  });

  it('records opponents by jersey number, or as unknown', () => {
    let g = run(start(), { type: 'SELECT_PLAYER', playerId: oppId(23) }, { type: 'RECORD', kind: 'FG2_MADE', team: 'opp', ...at(0) }, { type: 'SKIP_ASSIST' });
    g = run(g, { type: 'SELECT_PLAYER', playerId: 'o?' }, { type: 'RECORD', kind: 'FT_MADE', team: 'opp', ...at(0) });
    expect(teamPoints(g.events, 'opp')).toBe(3);
    const sent = g.outbox.filter((e) => e.team === 'OPP' && e.type !== 'SUB');
    expect(sent.map((e) => e.playerId)).toEqual([23, null]);
  });

  it('ignores stats for a player who is on the bench', () => {
    const g = run(start(), { type: 'SELECT_PLAYER', playerId: '6' }, { type: 'RECORD', kind: 'FG2_MADE', team: 'us', ...at(0) });
    expect(g.events).toHaveLength(0);
  });

  it('undo removes the last event and tells the server', () => {
    let g = run(start(), { type: 'SELECT_PLAYER', playerId: '1' }, { type: 'RECORD', kind: 'FG2_MADE', team: 'us', ...at(0) }, { type: 'SKIP_ASSIST' });
    g = run(g, { type: 'UNDO', ...at(0) });
    expect(teamPoints(g.events, 'us')).toBe(0);
    expect(g.outbox.at(-1)?.type).toBe('VOID');
  });

  it('counts every foul type in the player line', () => {
    const g = run(
      start(),
      { type: 'SELECT_PLAYER', playerId: '1' },
      { type: 'RECORD', kind: 'FOUL', team: 'us', ...at(0) },
      { type: 'RECORD', kind: 'FOUL_T', team: 'us', ...at(0) },
      { type: 'RECORD', kind: 'FOUL_U', team: 'us', ...at(0) },
    );
    expect(playerLine(g.events, '1', g.minutesSeconds).fouls).toBe(3);
  });

  it('gives every event its own id, so a resent upload is stored once', () => {
    const g = run(start(), { type: 'SELECT_PLAYER', playerId: '1' }, { type: 'RECORD', kind: 'DREB', team: 'us', ...at(0) });
    const ids = g.outbox.map((e) => e.clientId);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('the clock and minutes', () => {
  it('counts minutes from timestamps and splits them exactly at a substitution', () => {
    let g = run(start(), { type: 'TOGGLE_CLOCK', ...at(0) });
    g = run(g, { type: 'SUB', inId: '6', outId: '1', ...at(90_000) }); // 1:30 in
    g = run(g, { type: 'TICK', nowMs: T0 + 150_000 }); // another minute
    expect(g.minutesSeconds['1']).toBe(90);
    expect(g.minutesSeconds['6']).toBe(60);
    expect(g.minutesSeconds['2']).toBe(150);
    expect(g.clockSeconds).toBe(600 - 150);
  });

  it('stops the clock at zero', () => {
    let g = run(start(), { type: 'TOGGLE_CLOCK', ...at(0) });
    g = run(g, { type: 'TICK', nowMs: T0 + 700_000 });
    expect(g.clockSeconds).toBe(0);
    expect(g.running).toBe(false);
  });

  it('accepts nothing after the game has ended', () => {
    let g = run(start(), { type: 'END', stopId: newId(), ...at(0) });
    expect(g.ended).toBe(true);
    g = run(g, { type: 'SELECT_PLAYER', playerId: '1' }, { type: 'RECORD', kind: 'FG2_MADE', team: 'us', ...at(0) });
    expect(g.events).toHaveLength(0);
  });
});
