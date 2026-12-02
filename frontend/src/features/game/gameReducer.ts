import {
  OPP_UNKNOWN,
  oppId,
  serverPlayerId,
  teamOf,
  type GameAction,
  type GameEvent,
  type GameState,
  type Player,
  type StatKind,
  type SyncEvent,
  type SyncType,
  type Team,
} from './types';

export const COURT_SIZE = 5;
export const DEFAULT_PERIOD_SECONDS = 600; // 10-minute quarters (FIBA). Change to match league rules.

const POINTS: Partial<Record<StatKind, number>> = { FG2_MADE: 2, FG3_MADE: 3, FT_MADE: 1 };
const ASSISTABLE: StatKind[] = ['FG2_MADE', 'FG3_MADE'];

const wire = (team: Team) => (team === 'us' ? 'US' : 'OPP');
const courtOf = (state: GameState, team: Team) => (team === 'us' ? state.onCourt : state.oppOnCourt);
const withCourt = (state: GameState, team: Team, court: string[]): GameState =>
  team === 'us' ? { ...state, onCourt: court } : { ...state, oppOnCourt: court };

// Adds an event to the outbox, waiting to be uploaded.
function emit(
  state: GameState,
  id: string,
  nowMs: number,
  type: SyncType,
  fields: Partial<Pick<SyncEvent, 'team' | 'playerId' | 'otherPlayerId' | 'refClientId'>> = {},
): GameState {
  const event: SyncEvent = {
    clientId: id,
    seq: state.seq + 1,
    type,
    team: fields.team ?? 'US',
    playerId: fields.playerId ?? null,
    otherPlayerId: fields.otherPlayerId ?? null,
    refClientId: fields.refClientId ?? null,
    period: state.period,
    clockSeconds: state.clockSeconds,
    recordedAt: new Date(nowMs).toISOString(),
  };
  return { ...state, outbox: [...state.outbox, event], seq: state.seq + 1 };
}

export type NewGame = {
  fixtureId: number;
  roster: Player[];
  starters: string[];
  oppRoster?: Player[];
  oppStarters?: string[];
};

// A new game. Both starting fives are recorded as substitutions in at tip-off, so the server can work out
// minutes and plus/minus from the event log alone. newId makes one id per starter.
export function createGame(game: NewGame, newId: () => string, periodSeconds = DEFAULT_PERIOD_SECONDS): GameState {
  const oppStarters = (game.oppStarters ?? []).slice(0, COURT_SIZE);
  let state: GameState = {
    fixtureId: game.fixtureId,
    periodSeconds,
    period: 1,
    clockSeconds: periodSeconds,
    running: false,
    lastTickMs: null,
    roster: game.roster,
    onCourt: game.starters.slice(0, COURT_SIZE),
    oppRoster: game.oppRoster ?? [],
    oppOnCourt: oppStarters,
    oppStarters,
    oppVersion: 0,
    oppSavedVersion: 0,
    minutesSeconds: {},
    events: [],
    nextEventId: 1,
    selectedPlayerId: null,
    pendingAssistEventId: null,
    outbox: [],
    seq: 0,
    ended: false,
  };
  const now = Date.now();
  for (const id of state.onCourt) state = emit(state, newId(), now, 'SUB', { playerId: serverPlayerId(id) });
  for (const id of state.oppOnCourt) state = emit(state, newId(), now, 'SUB', { team: 'OPP', playerId: serverPlayerId(id) });
  return state;
}

// A game reopened from the phone's storage. If the clock was running when the app closed, it is stopped
// at the last saved time, because the time spent closed can't be known. Games saved before opponent
// tracking existed get empty opponent fields.
export function resumeGame(saved: GameState, newId: () => string): GameState {
  const game: GameState = {
    ...saved,
    oppRoster: saved.oppRoster ?? [],
    oppOnCourt: saved.oppOnCourt ?? [],
    oppStarters: saved.oppStarters ?? [],
    oppVersion: saved.oppVersion ?? 0,
    oppSavedVersion: saved.oppSavedVersion ?? 0,
  };
  if (!game.running) return { ...game, lastTickMs: null };
  const paused = { ...game, running: false, lastTickMs: null };
  return emit(paused, newId(), Date.now(), 'CLOCK_STOP');
}

// Counts whole seconds since the last tick using timestamps, so time spent with the app in the background is
// still counted correctly when the app comes back.
function advanceClock(state: GameState, nowMs: number): GameState {
  if (!state.running || state.lastTickMs === null) return state;
  const elapsed = Math.floor((nowMs - state.lastTickMs) / 1000);
  if (elapsed <= 0) return state;

  const seconds = Math.min(elapsed, state.clockSeconds);
  const minutesSeconds = { ...state.minutesSeconds };
  for (const id of [...state.onCourt, ...state.oppOnCourt]) {
    minutesSeconds[id] = (minutesSeconds[id] ?? 0) + seconds;
  }
  const clockSeconds = state.clockSeconds - seconds;

  if (clockSeconds === 0) {
    return { ...state, clockSeconds, minutesSeconds, running: false, lastTickMs: null };
  }
  return { ...state, clockSeconds, minutesSeconds, lastTickMs: state.lastTickMs + elapsed * 1000 };
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  const always = action.type === 'ACK' || action.type === 'SELECT_PLAYER' || action.type === 'OPP_SAVED';
  if (state.ended && !always) return state;

  switch (action.type) {
    case 'TICK':
      return advanceClock(state, action.nowMs);

    case 'TOGGLE_CLOCK': {
      if (state.running) {
        const settled = advanceClock(state, action.nowMs);
        return emit({ ...settled, running: false, lastTickMs: null }, action.id, action.nowMs, 'CLOCK_STOP');
      }
      if (state.clockSeconds === 0) return state;
      return emit({ ...state, running: true, lastTickMs: action.nowMs }, action.id, action.nowMs, 'CLOCK_START');
    }

    case 'SET_PERIOD': {
      if (state.running || action.period < 1 || action.period === state.period) return state;
      const next = { ...state, period: action.period, clockSeconds: state.periodSeconds, lastTickMs: null };
      return emit(next, action.id, action.nowMs, 'PERIOD');
    }

    case 'SELECT_PLAYER':
      return {
        ...state,
        selectedPlayerId: state.selectedPlayerId === action.playerId ? null : action.playerId,
      };

    case 'SUB': {
      // Minutes up to this moment belong to the old line-up, so settle the clock first.
      const s = advanceClock(state, action.nowMs);
      const team = teamOf(action.inId);
      if (action.inId === OPP_UNKNOWN) return state;
      if (action.outId !== null && teamOf(action.outId) !== team) return state;
      const court = courtOf(s, team);
      if (court.includes(action.inId)) return state;

      let next: GameState;
      if (action.outId !== null) {
        if (!court.includes(action.outId)) return state;
        next = withCourt(s, team, court.map((id) => (id === action.outId ? action.inId : id)));
        if (action.outId === s.selectedPlayerId) next = { ...next, selectedPlayerId: null };
      } else {
        if (court.length >= COURT_SIZE) return state;
        next = withCourt(s, team, [...court, action.inId]);
      }
      return emit(next, action.id, action.nowMs, 'SUB', {
        team: wire(team),
        playerId: serverPlayerId(action.inId),
        otherPlayerId: serverPlayerId(action.outId),
      });
    }

    case 'RECORD': {
      const s = advanceClock(state, action.nowMs);
      const selected = s.selectedPlayerId;
      let playerId: string | null;
      if (action.team === 'us') {
        if (!selected || teamOf(selected) !== 'us' || !s.onCourt.includes(selected)) return state;
        playerId = selected;
      } else {
        // An opponent on court, the "unknown player" button, or the quick score buttons (no one selected).
        playerId = selected && teamOf(selected) === 'opp' && s.oppOnCourt.includes(selected) ? selected : null;
      }

      const event: GameEvent = {
        id: s.nextEventId,
        clientId: action.id,
        period: s.period,
        clockSeconds: s.clockSeconds,
        team: action.team,
        kind: action.kind,
        playerId,
        assistId: null,
        points: POINTS[action.kind] ?? 0,
      };
      // Ask who assisted when a teammate of the shooter is on court to have passed the ball.
      const teammates = courtOf(s, action.team).filter((id) => id !== playerId);
      const awaitAssist = ASSISTABLE.includes(action.kind) && teammates.length > 0;
      const next = {
        ...s,
        events: [...s.events, event],
        nextEventId: s.nextEventId + 1,
        pendingAssistEventId: awaitAssist ? event.id : null,
      };
      return emit(next, action.id, action.nowMs, action.kind, {
        team: wire(action.team),
        playerId: serverPlayerId(playerId),
      });
    }

    case 'ASSIGN_ASSIST': {
      if (state.pendingAssistEventId === null) return state;
      const shot = state.events.find((e) => e.id === state.pendingAssistEventId);
      if (!shot) return { ...state, pendingAssistEventId: null };
      if (action.playerId === shot.playerId || !courtOf(state, shot.team).includes(action.playerId)) return state;
      const next = {
        ...state,
        events: state.events.map((e) => (e.id === shot.id ? { ...e, assistId: action.playerId } : e)),
        pendingAssistEventId: null,
      };
      return emit(next, action.id, action.nowMs, 'ASSIST', {
        team: wire(shot.team),
        playerId: serverPlayerId(action.playerId),
        refClientId: shot.clientId,
      });
    }

    case 'SKIP_ASSIST':
      return { ...state, pendingAssistEventId: null };

    case 'UNDO': {
      const last = state.events[state.events.length - 1];
      if (!last) return state;
      // The undo is recorded as its own event, so the server keeps a log of every correction.
      const next = { ...state, events: state.events.slice(0, -1), pendingAssistEventId: null };
      return emit(next, action.id, action.nowMs, 'VOID', { refClientId: last.clientId });
    }

    case 'ADD_OPP_PLAYER': {
      if (!Number.isInteger(action.jersey) || action.jersey < 0 || action.jersey > 99) return state;
      const id = oppId(action.jersey);
      const name = action.name.trim();
      const existing = state.oppRoster.find((p) => p.id === id);
      if (existing && (!name || existing.name === name)) return state;
      const player: Player = { id, jersey: action.jersey, name, position: '' };
      const oppRoster = existing
        ? state.oppRoster.map((p) => (p.id === id ? player : p))
        : [...state.oppRoster, player].sort((a, b) => a.jersey - b.jersey);
      return { ...state, oppRoster, oppVersion: state.oppVersion + 1 };
    }

    case 'OPP_SAVED':
      return { ...state, oppSavedVersion: Math.max(state.oppSavedVersion, action.version) };

    case 'END': {
      let s = advanceClock(state, action.nowMs);
      if (s.running) s = emit({ ...s, running: false, lastTickMs: null }, action.stopId, action.nowMs, 'CLOCK_STOP');
      return { ...emit(s, action.id, action.nowMs, 'END'), ended: true, selectedPlayerId: null, pendingAssistEventId: null };
    }

    case 'ACK': {
      if (action.clientIds.length === 0) return state;
      const done = new Set(action.clientIds);
      return { ...state, outbox: state.outbox.filter((e) => !done.has(e.clientId)) };
    }

    default:
      return state;
  }
}

// The opponent line-up as the server stores it, for re-sending after players are added mid-game.
export function opponentEntries(state: GameState) {
  return state.oppRoster.map((p) => ({ jersey: p.jersey, name: p.name || null, starter: state.oppStarters.includes(p.id) }));
}
