export type Team = 'us' | 'opp';

export type Player = {
  id: string; // roster player id as a string
  jersey: number;
  name: string;
  position: string;
};

export type StatKind =
  | 'FG2_MADE' | 'FG2_MISS'
  | 'FG3_MADE' | 'FG3_MISS'
  | 'FT_MADE' | 'FT_MISS'
  | 'OREB' | 'DREB'
  | 'STL' | 'BLK' | 'TO' | 'FOUL';

// A recorded stat, as shown in the play-by-play and used for player totals.
export type GameEvent = {
  id: number;
  clientId: string; // same id as the event sent to the server
  period: number;
  clockSeconds: number; // game clock remaining when the event happened
  team: Team;
  kind: StatKind;
  playerId: string | null; // null for opponent events
  assistId: string | null; // set on made field goals when an assist is recorded
  points: number;
};

export type SyncType = StatKind | 'ASSIST' | 'SUB' | 'CLOCK_START' | 'CLOCK_STOP' | 'PERIOD' | 'VOID' | 'END';

// An event waiting to be uploaded. The phone makes the clientId, so a retried upload is stored only once.
export type SyncEvent = {
  clientId: string;
  seq: number;
  type: SyncType;
  team: 'US' | 'OPP';
  playerId: number | null;
  otherPlayerId: number | null;
  refClientId: string | null;
  period: number;
  clockSeconds: number;
  recordedAt: string; // ISO time on the phone
};

export type GameState = {
  fixtureId: number;
  periodSeconds: number;
  period: number;
  clockSeconds: number;
  running: boolean;
  lastTickMs: number | null;
  roster: Player[];
  onCourt: string[];
  minutesSeconds: Record<string, number>;
  events: GameEvent[];
  nextEventId: number;
  selectedPlayerId: string | null;
  pendingAssistEventId: number | null;
  // Everything recorded but not yet confirmed by the server, oldest first.
  outbox: SyncEvent[];
  seq: number;
  ended: boolean;
};

// Every action that records something carries a new id (made with expo-crypto) and the phone's time.
type Stamp = { id: string; nowMs: number };

export type GameAction =
  | { type: 'TICK'; nowMs: number }
  | ({ type: 'TOGGLE_CLOCK' } & Stamp)
  | ({ type: 'SET_PERIOD'; period: number } & Stamp)
  | { type: 'SELECT_PLAYER'; playerId: string }
  | ({ type: 'SUB'; inId: string; outId: string | null } & Stamp)
  | ({ type: 'RECORD'; kind: StatKind; team: Team } & Stamp)
  | ({ type: 'ASSIGN_ASSIST'; playerId: string } & Stamp)
  | { type: 'SKIP_ASSIST' }
  | ({ type: 'UNDO' } & Stamp)
  | ({ type: 'END'; stopId: string } & Stamp)
  | { type: 'ACK'; clientIds: string[] };
