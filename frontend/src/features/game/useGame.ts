import { randomUUID } from 'expo-crypto';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { saveOpponentLineupOnServer } from '@/lib/api';

import { createGame, gameReducer, opponentEntries, resumeGame } from './gameReducer';
import { clearGame, saveGame } from './storage';
import { openGames, uploadBatch, type SyncStatus } from './sync';
import type { GameAction, GameState, Player, StatKind, Team } from './types';

const SYNC_EVERY_MS = 2000;
const SAVE_EVERY_MS = 5000;

type Options = {
  fixtureId: number;
  roster: Player[];
  starters: string[];
  oppRoster: Player[];
  oppStarters: string[];
  saved: GameState | null; // a game reopened from the phone's storage
  userId: number;
};

// Holds the live game. Every action is saved on the phone straight away and uploaded in the background,
// so recording works the same with or without a connection.
export function useGame({ fixtureId, roster, starters, oppRoster, oppStarters, saved, userId }: Options) {
  const [state, setState] = useState<GameState>(() =>
    saved ? resumeGame(saved, randomUUID) : createGame({ fixtureId, roster, starters, oppRoster, oppStarters }, randomUUID),
  );
  const [online, setOnline] = useState<boolean | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [rejectedCount, setRejectedCount] = useState(0);
  const latest = useRef(state);
  const inFlight = useRef(false);

  useEffect(() => {
    latest.current = state;
  }, [state]);

  const dispatch = useCallback((action: GameAction) => {
    setState((current) => gameReducer(current, action));
  }, []);

  // Clock: ticks four times a second while running; minutes come from timestamps, so they stay exact.
  useEffect(() => {
    if (!state.running) return;
    const id = setInterval(() => dispatch({ type: 'TICK', nowMs: Date.now() }), 250);
    return () => clearInterval(id);
  }, [state.running, dispatch]);

  // Save on the phone whenever something is recorded, and every few seconds while the clock runs.
  useEffect(() => {
    saveGame(latest.current);
  }, [state.outbox, state.events, state.onCourt, state.period, state.running, state.ended]);
  useEffect(() => {
    if (!state.running) return;
    const id = setInterval(() => saveGame(latest.current), SAVE_EVERY_MS);
    return () => clearInterval(id);
  }, [state.running]);

  // While this game is on screen, it syncs itself (the background syncer skips it).
  useEffect(() => {
    openGames.add(fixtureId);
    return () => {
      openGames.delete(fixtureId);
      saveGame(latest.current);
    };
  }, [fixtureId]);

  // Upload waiting events whenever there are any. A failed upload just means offline: they stay saved.
  useEffect(() => {
    const run = async () => {
      const outbox = latest.current.outbox;
      if (inFlight.current || outbox.length === 0) return;
      inFlight.current = true;
      setSyncing(true);
      try {
        const { done, rejected } = await uploadBatch(fixtureId, userId, outbox);
        setOnline(true);
        if (rejected.length) setRejectedCount((n) => n + rejected.length);
        dispatch({ type: 'ACK', clientIds: done });
      } catch {
        setOnline(false);
      } finally {
        inFlight.current = false;
        setSyncing(false);
      }
    };
    run();
    const id = setInterval(run, SYNC_EVERY_MS);
    return () => clearInterval(id);
  }, [fixtureId, userId, dispatch]);

  // Opponent players added during the game: send the updated list until the server has it.
  const oppBehind = state.oppVersion > state.oppSavedVersion;
  useEffect(() => {
    if (!oppBehind) return;
    let cancelled = false;
    const run = async () => {
      const s = latest.current;
      if (s.oppVersion <= s.oppSavedVersion) return;
      try {
        await saveOpponentLineupOnServer(fixtureId, userId, opponentEntries(s));
        if (!cancelled) dispatch({ type: 'OPP_SAVED', version: s.oppVersion });
      } catch {
        // Offline: try again on the next round.
      }
    };
    run();
    const id = setInterval(run, SYNC_EVERY_MS * 2);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [oppBehind, state.oppVersion, fixtureId, userId, dispatch]);

  // A finished game that has fully synced no longer needs to be kept on the phone.
  useEffect(() => {
    if (state.ended && state.outbox.length === 0 && !oppBehind) clearGame(fixtureId);
  }, [state.ended, state.outbox.length, oppBehind, fixtureId]);

  const pending = state.outbox.length + (oppBehind ? 1 : 0);
  const status: SyncStatus = pending === 0 ? 'synced' : syncing ? 'syncing' : online === false ? 'offline' : 'waiting';

  const actions = useMemo(
    () => ({
      toggleClock: () => dispatch({ type: 'TOGGLE_CLOCK', id: randomUUID(), nowMs: Date.now() }),
      setPeriod: (period: number) => dispatch({ type: 'SET_PERIOD', period, id: randomUUID(), nowMs: Date.now() }),
      selectPlayer: (playerId: string) => dispatch({ type: 'SELECT_PLAYER', playerId }),
      sub: (inId: string, outId: string | null) => dispatch({ type: 'SUB', inId, outId, id: randomUUID(), nowMs: Date.now() }),
      record: (kind: StatKind, team: Team) => dispatch({ type: 'RECORD', kind, team, id: randomUUID(), nowMs: Date.now() }),
      assignAssist: (playerId: string) => dispatch({ type: 'ASSIGN_ASSIST', playerId, id: randomUUID(), nowMs: Date.now() }),
      skipAssist: () => dispatch({ type: 'SKIP_ASSIST' }),
      undo: () => dispatch({ type: 'UNDO', id: randomUUID(), nowMs: Date.now() }),
      addOpponent: (jersey: number, name: string) => dispatch({ type: 'ADD_OPP_PLAYER', jersey, name }),
      endGame: () => dispatch({ type: 'END', id: randomUUID(), stopId: randomUUID(), nowMs: Date.now() }),
    }),
    [dispatch],
  );

  return { state, actions, sync: { status, pending, rejectedCount } };
}
