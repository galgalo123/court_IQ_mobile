import type { GameAction, GameEvent, GameState, Player, StatKind, SyncEvent, SyncType } from './types';

export const COURT_SIZE = 5;
export const DEFAULT_PERIOD_SECONDS = 600; // 10-minute quarters (FIBA). Change to match league rules.

const POINTS: Partial<Record<StatKind, number>> = { FG2_MADE: 2, FG3_MADE: 3, FT_MADE: 1 };
const ASSISTABLE: StatKind[] = ['FG2_MADE', 'FG3_MADE'];

const num = (id: string | null) => (id === null ? null : Number(id));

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

// A new game. The starting five are recorded as substitutions in at tip-off, so the server can work out
// minutes and plus/minus from the event log alone. newId makes one id per starter.
export function createGame(
  fixtureId: number,
  roster: Player[],
  starterIds: string[],
  newId: () => string,
  periodSeconds = DEFAULT_PERIOD_SECONDS,
): GameState {
  let state: GameState = {
    fixtureId,
    periodSeconds,
    period: 1,
    clockSeconds: periodSeconds,
    running: false,
    lastTickMs: null,
    roster,
    onCourt: starterIds.slice(0, COURT_SIZE),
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
  for (const id of state.onCourt) state = emit(state, newId(), now, 'SUB', { playerId: Number(id) });
  return state;
}

// A game reopened from the phone's storage. If the clock was running when the app closed, it is stopped
// at the last saved time, because the time spent closed can't be known.
export function resumeGame(saved: GameState, newId: () => string): GameState {
  if (!saved.running) return { ...saved, lastTickMs: null };
  const paused = { ...saved, running: false, lastTickMs: null };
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
  for (const id of state.onCourt) {
    minutesSeconds[id] = (minutesSeconds[id] ?? 0) + seconds;
  }
  const clockSeconds = state.clockSeconds - seconds;

  if (clockSeconds === 0) {
    return { ...state, clockSeconds, minutesSeconds, running: false, lastTickMs: null };
  }
  return { ...state, clockSeconds, minutesSeconds, lastTickMs: state.lastTickMs + elapsed * 1000 };
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  if (state.ended && action.type !== 'ACK' && action.type !== 'SELECT_PLAYER') return state;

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
      if (s.onCourt.includes(action.inId)) return state;

      let next: GameState;
      if (action.outId !== null) {
        if (!s.onCourt.includes(action.outId)) return state;
        next = {
          ...s,
          onCourt: s.onCourt.map((id) => (id === action.outId ? action.inId : id)),
          selectedPlayerId: action.outId === s.selectedPlayerId ? null : s.selectedPlayerId,
        };
      } else {
        if (s.onCourt.length >= COURT_SIZE) return state;
        next = { ...s, onCourt: [...s.onCourt, action.inId] };
      }
      return emit(next, action.id, action.nowMs, 'SUB', { playerId: num(action.inId), otherPlayerId: num(action.outId) });
    }

    case 'RECORD': {
      const s = advanceClock(state, action.nowMs);
      const playerId = action.team === 'us' ? s.selectedPlayerId : null;
      if (action.team === 'us' && (!playerId || !s.onCourt.includes(playerId))) return state;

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
      const awaitAssist = action.team === 'us' && ASSISTABLE.includes(action.kind);
      const next = {
        ...s,
        events: [...s.events, event],
        nextEventId: s.nextEventId + 1,
        pendingAssistEventId: awaitAssist ? event.id : null,
      };
      return emit(next, action.id, action.nowMs, action.kind, {
        team: action.team === 'us' ? 'US' : 'OPP',
        playerId: num(playerId),
      });
    }

    case 'ASSIGN_ASSIST': {
      if (state.pendingAssistEventId === null) return state;
      if (action.playerId === state.selectedPlayerId || !state.onCourt.includes(action.playerId)) return state;
      const shot = state.events.find((e) => e.id === state.pendingAssistEventId);
      if (!shot) return { ...state, pendingAssistEventId: null };
      const next = {
        ...state,
        events: state.events.map((e) => (e.id === shot.id ? { ...e, assistId: action.playerId } : e)),
        pendingAssistEventId: null,
      };
      return emit(next, action.id, action.nowMs, 'ASSIST', { playerId: Number(action.playerId), refClientId: shot.clientId });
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
