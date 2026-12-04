import Constants from 'expo-constants';

import type { Team } from '@/features/team';

// The backend address. During development the backend runs on the same computer as the Expo server, so
// by default the app uses that computer's address with port 8082. This keeps working when the computer
// changes Wi-Fi network. Set EXPO_PUBLIC_API_URL in frontend/.env only to point somewhere else.
function devServerBackend(): string {
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return host ? `http://${host}:8082` : 'http://localhost:8082';
}

const BASE_URL = process.env.EXPO_PUBLIC_API_URL || devServerBackend();

// Stop waiting after this long, so a dead connection shows an error instead of spinning forever.
const TIMEOUT_MS = 15000;

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';

// The login token for the signed-in person, sent with every request. The auth context sets it.
let authToken: string | null = null;
let onExpired: (() => void) | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

// Called when the server says the saved login is no longer valid, so the app can return to sign-in.
export function onSessionExpired(handler: (() => void) | null) {
  onExpired = handler;
}

function authHeaders(json: boolean): Record<string, string> {
  const headers: Record<string, string> = {};
  if (json) headers['Content-Type'] = 'application/json';
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  return headers;
}

// Adds the login token to a photo or video address, for image and video players that can't send headers.
function withToken(url: string): string {
  return authToken ? `${url}${url.includes('?') ? '&' : '?'}access_token=${encodeURIComponent(authToken)}` : url;
}

// Sends a request and returns the parsed response. Server errors arrive as plain text,
// so they're thrown with the server's own message.
async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const url = `${BASE_URL}${path}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: authHeaders(body !== undefined),
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (e) {
    const aborted = e instanceof Error && e.name === 'AbortError';
    throw new Error(
      aborted
        ? `The server at ${BASE_URL} did not reply within 15 seconds. Check that the backend window is still running.`
        : `Could not reach the server at ${BASE_URL}. Check that the backend is running on your computer and that this phone is on the same Wi-Fi.`,
    );
  } finally {
    clearTimeout(timer);
  }

  const text = await response.text();
  if (response.status === 401 && authToken) onExpired?.();
  if (!response.ok) {
    throw new Error(text || `Request failed with status ${response.status}`);
  }
  if (text === '') return undefined as T;

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(
      `The server at ${BASE_URL} returned a web page instead of data (status ${response.status}). ` +
        'The backend may be out of date. Restart it and try again.',
    );
  }
}

const apiGet = <T>(path: string) => request<T>('GET', path);
const apiPost = <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {});
const apiPut = <T>(path: string, body: unknown) => request<T>('PUT', path, body);
const apiDelete = (path: string) => request<void>('DELETE', path);

// ---------- Teams ----------

export type ServerTeam = {
  id: number;
  name: string;
  gender: 'men' | 'women';
  leagueIds: string[];
  country: string | null;
  city: string | null;
  homeVenue: string | null;
};

// Converts the server's team into the shape the app keeps in its session.
export function toAppTeam(team: ServerTeam): Team {
  return {
    id: String(team.id),
    name: team.name,
    gender: team.gender,
    leagueIds: team.leagueIds ?? [],
    country: team.country ?? '',
    city: team.city ?? '',
    homeVenue: team.homeVenue ?? '',
  };
}

export function getTeamOnServer(teamId: number) {
  return apiGet<ServerTeam>(`/api/teams/${teamId}`);
}

export type TeamUpdate = {
  name?: string;
  leagueIds?: string[];
  country?: string;
  city?: string;
  homeVenue?: string;
};

// Manager only.
export function updateTeamOnServer(teamId: string, userId: number, changes: TeamUpdate) {
  return apiPut<ServerTeam>(`/api/teams/${teamId}`, { userId, ...changes });
}

// ---------- Team code ----------

export type TeamCode = { code: string; teamId: number; createdAt: string };

// Manager only. The same code works for everyone until the manager replaces it.
export function getTeamCodeOnServer(teamId: string, userId: number) {
  return apiGet<TeamCode>(`/api/teams/${teamId}/invitation?userId=${userId}`);
}

export function resetTeamCodeOnServer(teamId: string, userId: number) {
  return apiPost<TeamCode>(`/api/teams/${teamId}/invitation/reset?userId=${userId}`);
}

// ---------- Accounts ----------

export type SignInResult = {
  id: number;
  name: string;
  email: string;
  role: string;
  approved: boolean;
  teamId: number | null;
  manager: boolean;
  gender: string | null;
  position: string | null;
  heightInches: number | null;
  height: string | null;
  team: ServerTeam;
  token: string | null; // only on sign-in
};

// identifier is an email address or a phone number.
export function signInOnServer(identifier: string, password: string) {
  return apiPost<SignInResult>('/api/auth/sign-in', { identifier, password });
}

// Who the saved login belongs to, with their latest role, team and approval.
export function getMeOnServer() {
  return apiGet<SignInResult>('/api/auth/me');
}

export function signOutOnServer() {
  return apiPost<void>('/api/auth/sign-out');
}

// ---------- Staff notes on players ----------

export type PlayerNote = { id: number; rosterPlayerId: number; authorId: number; authorName: string; body: string; createdAt: string };

export function getPlayerNotesOnServer(rosterPlayerId: number) {
  return apiGet<PlayerNote[]>(`/api/roster/${rosterPlayerId}/notes`);
}

export function addPlayerNoteOnServer(rosterPlayerId: number, body: string) {
  return apiPost<PlayerNote>(`/api/roster/${rosterPlayerId}/notes`, { body });
}

export function deletePlayerNoteOnServer(noteId: number) {
  return apiDelete(`/api/notes/${noteId}`);
}

// ---------- Passwords ----------

export type ResetCode = { userId: number; name: string; code: string; expiresAt: string };

// The manager makes a one-time code for a team member (the head coach makes one for the manager).
export function makeResetCodeOnServer(teamId: number | string, userId: number) {
  return apiPost<ResetCode>(`/api/teams/${teamId}/members/${userId}/reset-code`);
}

// Sets a new password with the code from the manager. Works without signing in.
export function resetPasswordOnServer(identifier: string, code: string, newPassword: string) {
  return apiPost<void>('/api/auth/reset-password', { identifier, code, newPassword });
}

export function changePasswordOnServer(currentPassword: string, newPassword: string) {
  return apiPost<void>('/api/auth/change-password', { currentPassword, newPassword });
}

export type ManagerInput = {
  name: string;
  email: string;
  phone: string;
  password: string;
  teamName: string;
  gender: string;
  leagueIds: string[];
  country: string;
  city: string;
  homeVenue: string;
};

export type ManagerResult = {
  userId: number;
  name: string;
  email: string;
  role: string;
  team: ServerTeam;
  code: string;
  token: string;
};

export function registerManagerOnServer(input: ManagerInput) {
  return apiPost<ManagerResult>('/api/onboarding/manager', input);
}

export type CodePreview = {
  valid: boolean;
  reason: string | null;
  teamName: string | null;
  gender: string | null;
  leagueIds: string[] | null;
};

export function previewCodeOnServer(code: string) {
  return apiGet<CodePreview>(`/api/onboarding/invitations/${encodeURIComponent(code.trim().toUpperCase())}`);
}

export type JoinInput = {
  code: string;
  name: string;
  email: string;
  phone: string;
  password: string;
  role: string;
  gender?: string;
  position?: string;
  heightInches?: number;
  dateOfBirth?: string;
};

export type JoinResult = {
  userId: number;
  name: string;
  email: string;
  role: string;
  approved: boolean;
  team: ServerTeam;
  token: string;
};

// Known Kenyan clubs for the "find your team" step. onCourtIQ: the club already has a team here.
export type DirectoryTeam = {
  id: string;
  name: string;
  gender: 'men' | 'women';
  leagueIds: string[];
  city: string | null;
  note: string | null;
  onCourtIQ: boolean;
};

export function getDirectoryOnServer(gender: 'men' | 'women') {
  return apiGet<DirectoryTeam[]>(`/api/onboarding/directory?gender=${gender}`);
}

export function joinWithCodeOnServer(input: JoinInput) {
  return apiPost<JoinResult>('/api/onboarding/join', input);
}

export type ProfileResult = {
  id: number;
  name: string;
  gender: string;
  position: string;
  heightInches: number;
  height: string;
  dateOfBirth: string | null;
};

export function getProfileOnServer(userId: number) {
  return apiGet<ProfileResult>(`/api/users/${userId}`);
}

export type MemberResult = {
  userId: number;
  name: string;
  role: string;
  manager: boolean;
  approved: boolean; // false for a coach or doctor still waiting for the manager
  gender: string | null;
  position: string | null;
  heightInches: number | null;
  height: string | null;
};

export function getTeamMembersOnServer(teamId: number | string) {
  return apiGet<MemberResult[]>(`/api/teams/${teamId}/members`);
}

export function approveMemberOnServer(teamId: number | string, userId: number) {
  return apiPost<MemberResult>(`/api/teams/${teamId}/members/${userId}/approve`);
}

export function removeMemberOnServer(teamId: number | string, userId: number) {
  return apiDelete(`/api/teams/${teamId}/members/${userId}`);
}

// ---------- Fixtures ----------

export type HomeAway = 'HOME' | 'AWAY' | 'NEUTRAL';
export type FixtureStatus = 'SCHEDULED' | 'LIVE' | 'FINAL' | 'POSTPONED' | 'CANCELLED';

export type Fixture = {
  id: number;
  teamId: number;
  leagueId: string;
  opponent: string;
  location: string | null;
  homeAway: HomeAway;
  startsAt: string; // ISO instant
  status: FixtureStatus;
  teamScore: number | null;
  opponentScore: number | null;
};

export type FixtureInput = {
  leagueId: string;
  opponent: string;
  location: string;
  homeAway: HomeAway;
  startsAt: string;
};

export function getFixturesOnServer(teamId: string, userId: number) {
  return apiGet<Fixture[]>(`/api/teams/${teamId}/fixtures?userId=${userId}`);
}

export function createFixtureOnServer(teamId: string, userId: number, input: FixtureInput) {
  return apiPost<Fixture>(`/api/teams/${teamId}/fixtures`, { userId, ...input });
}

export function updateFixtureOnServer(fixtureId: number, userId: number, input: FixtureInput) {
  return apiPut<Fixture>(`/api/fixtures/${fixtureId}`, { userId, ...input });
}

export function setFixtureResultOnServer(
  fixtureId: number,
  userId: number,
  result: { status: FixtureStatus; teamScore?: number; opponentScore?: number },
) {
  return apiPost<Fixture>(`/api/fixtures/${fixtureId}/result`, { userId, ...result });
}

export function deleteFixtureOnServer(fixtureId: number, userId: number) {
  return apiDelete(`/api/fixtures/${fixtureId}?userId=${userId}`);
}

// ---------- Roster ----------

export type RosterPlayer = {
  id: number;
  teamId: number;
  name: string;
  position: string | null;
  jersey: number | null;
  hasAccount: boolean;
  hasPhone: boolean;
  userId: number | null; // the player's account, once they've joined
};

export type RosterInput = {
  name: string;
  position?: string | null;
  jersey?: number | null;
  phone?: string | null;
};

export function getRosterOnServer(teamId: string, userId: number) {
  return apiGet<RosterPlayer[]>(`/api/teams/${teamId}/roster?userId=${userId}`);
}

export function addRosterPlayerOnServer(teamId: string, userId: number, input: RosterInput) {
  return apiPost<RosterPlayer>(`/api/teams/${teamId}/roster`, { userId, ...input });
}

export function updateRosterPlayerOnServer(playerId: number, userId: number, input: RosterInput) {
  return apiPut<RosterPlayer>(`/api/roster/${playerId}`, { userId, ...input });
}

export function removeRosterPlayerOnServer(playerId: number, userId: number) {
  return apiDelete(`/api/roster/${playerId}?userId=${userId}`);
}

// ---------- Game line-ups ----------

export type LineupPlayer = {
  rosterPlayerId: number;
  name: string;
  position: string | null;
  jersey: number;
  starter: boolean;
  userId?: number | null; // the player's account, if they have one
};

export type LineupEntry = { rosterPlayerId: number; jersey: number; starter: boolean };

export function getLineupOnServer(fixtureId: number, userId: number) {
  return apiGet<LineupPlayer[]>(`/api/fixtures/${fixtureId}/lineup?userId=${userId}`);
}

export function saveLineupOnServer(fixtureId: number, userId: number, players: LineupEntry[]) {
  return apiPut<LineupPlayer[]>(`/api/fixtures/${fixtureId}/lineup`, { userId, players });
}

// ---------- Opponent line-ups ----------

// Opponent players are known by jersey number; the name is optional.
export type OpponentEntry = { jersey: number; name: string | null; starter: boolean };

export type OpponentLineup = {
  players: OpponentEntry[];
  remembered: { jersey: number; name: string | null }[]; // seen in earlier games against this opponent
};

export function getOpponentLineupOnServer(fixtureId: number, userId: number) {
  return apiGet<OpponentLineup>(`/api/fixtures/${fixtureId}/opponent-lineup?userId=${userId}`);
}

export function saveOpponentLineupOnServer(fixtureId: number, userId: number, players: OpponentEntry[]) {
  return apiPut<OpponentLineup>(`/api/fixtures/${fixtureId}/opponent-lineup`, { userId, players });
}

// ---------- Live game events ----------

export type UploadResult = {
  accepted: string[];
  rejected: { clientId: string | null; reason: string }[];
  teamScore: number;
  opponentScore: number;
  status: FixtureStatus;
};

// Sends recorded events. Events the server already has are accepted again without being stored twice.
export function uploadEventsOnServer(fixtureId: number, userId: number, events: import('@/features/game/types').SyncEvent[]) {
  return apiPost<UploadResult>(`/api/fixtures/${fixtureId}/events`, { userId, events });
}

export type ServerGameEvent = {
  clientId: string;
  seq: number;
  type: string;
  team: 'US' | 'OPP';
  playerId: number | null;
  otherPlayerId: number | null;
  refClientId: string | null;
  period: number;
  clockSeconds: number;
  recordedAt: string | null;
};

export type GameLog = {
  fixtureId: number;
  status: FixtureStatus;
  teamScore: number;
  opponentScore: number;
  events: ServerGameEvent[];
};

export function getGameLogOnServer(fixtureId: number, userId: number) {
  return apiGet<GameLog>(`/api/fixtures/${fixtureId}/events?userId=${userId}`);
}

// ---------- Season ----------

export type SeasonPlayer = { id: number; name: string; position: string | null; jersey: number | null; active: boolean };

export type SeasonGame = {
  fixtureId: number;
  opponent: string;
  leagueId: string;
  homeAway: HomeAway | null;
  startsAt: string;
  teamScore: number;
  opponentScore: number;
  events: ServerGameEvent[];
};

export type Season = { myRosterPlayerId: number | null; players: SeasonPlayer[]; games: SeasonGame[] };

// Every finished game the team recorded live, with its event log.
export function getSeasonOnServer(teamId: string, userId: number) {
  return apiGet<Season>(`/api/teams/${teamId}/season?userId=${userId}`);
}

// ---------- Medical ----------

export type InjuryStatus = 'OUT' | 'RECOVERING' | 'RESTRICTED' | 'CLEARED';
export type AvailabilityStatus = 'AVAILABLE' | Exclude<InjuryStatus, 'CLEARED'>;
export type Severity = 'MINOR' | 'MODERATE' | 'SEVERE';
export type OutUnit = 'DAYS' | 'WEEKS' | 'MONTHS';

// The full record. Only the team doctor receives these.
export type Injury = {
  id: number;
  rosterPlayerId: number;
  playerName: string;
  jersey: number | null;
  bodyPart: string;
  diagnosis: string | null;
  severity: Severity;
  status: InjuryStatus;
  injuredOn: string; // YYYY-MM-DD
  expectedOut: number | null;
  expectedOutUnit: OutUnit | null;
  expectedReturn: string | null;
  treatment: string | null;
  doctorNotes: string | null;
  playerNote: string | null;
  followUpOn: string | null;
  clearedOn: string | null;
  updatedAt: string;
};

export type InjuryInput = {
  rosterPlayerId: number;
  bodyPart: string;
  diagnosis?: string;
  severity: Severity;
  status: Exclude<InjuryStatus, 'CLEARED'>;
  injuredOn: string;
  expectedOut?: number | null;
  expectedOutUnit?: OutUnit | null;
  treatment?: string;
  doctorNotes?: string;
  playerNote?: string;
  followUpOn?: string | null;
};

// What everyone on the team sees. bodyPart is only sent to staff.
export type Availability = {
  rosterPlayerId: number;
  name: string;
  jersey: number | null;
  position: string | null;
  status: AvailabilityStatus;
  expectedReturn: string | null;
  bodyPart: string | null;
};

export type MyHealth = {
  status: AvailabilityStatus;
  expectedReturn: string | null;
  bodyPart: string | null;
  playerNote: string | null;
  injuredOn: string | null;
  followUpOn: string | null;
};

export function getInjuriesOnServer(teamId: string, userId: number) {
  return apiGet<Injury[]>(`/api/teams/${teamId}/injuries?userId=${userId}`);
}

export function createInjuryOnServer(teamId: string, userId: number, input: InjuryInput) {
  return apiPost<Injury>(`/api/teams/${teamId}/injuries`, { userId, ...input });
}

export function updateInjuryOnServer(injuryId: number, userId: number, input: InjuryInput) {
  return apiPut<Injury>(`/api/injuries/${injuryId}`, { userId, ...input });
}

export function clearInjuryOnServer(injuryId: number, userId: number, playerNote?: string) {
  return apiPost<Injury>(`/api/injuries/${injuryId}/clear`, { userId, playerNote });
}

export function getAvailabilityOnServer(teamId: string, userId: number) {
  return apiGet<Availability[]>(`/api/teams/${teamId}/availability?userId=${userId}`);
}

export function getMyHealthOnServer(teamId: string, userId: number) {
  return apiGet<MyHealth>(`/api/teams/${teamId}/my-health?userId=${userId}`);
}

// ---------- Photos ----------

export type PhotoOwner = 'user' | 'roster' | 'team';

// Where a photo is stored and its version; the version changes whenever the photo is replaced.
export type PhotoSource = { type: string; id: number; v: number };

export type PhotoIndex = {
  team: PhotoSource | null;
  users: Record<string, PhotoSource>;
  roster: Record<string, PhotoSource>;
};

export function getPhotosOnServer(teamId: string | number, userId: number) {
  return apiGet<PhotoIndex>(`/api/teams/${teamId}/photos?userId=${userId}`);
}

export function uploadPhotoOnServer(owner: PhotoOwner, id: number, userId: number, base64: string, contentType: string) {
  return apiPut<PhotoSource>(`/api/photos/${owner}/${id}`, { userId, base64, contentType });
}

export function deletePhotoOnServer(owner: PhotoOwner, id: number, userId: number) {
  return apiDelete(`/api/photos/${owner}/${id}?userId=${userId}`);
}

// The image address for a photo; the version makes the phone fetch a fresh copy after a change.
export function photoUrl(src: PhotoSource | null | undefined): string | null {
  return src ? withToken(`${BASE_URL}/api/photos/${src.type.toLowerCase()}/${src.id}?v=${src.v}`) : null;
}

// ---------- Game film ----------

export type Footage = {
  id: number;
  fixtureId: number;
  kind: 'LINK' | 'VIDEO';
  title: string;
  url: string | null; // for a link
  videoPath: string | null; // for an uploaded video
  sizeBytes: number | null;
  addedBy: number;
  addedAt: string;
};

export function getFootageOnServer(fixtureId: number, userId: number) {
  return apiGet<Footage[]>(`/api/fixtures/${fixtureId}/footage?userId=${userId}`);
}

export function addFootageLinkOnServer(fixtureId: number, userId: number, title: string, url: string) {
  return apiPost<Footage>(`/api/fixtures/${fixtureId}/footage/link`, { userId, title, url });
}

export function deleteFootageOnServer(footageId: number, userId: number) {
  return apiDelete(`/api/footage/${footageId}?userId=${userId}`);
}

// Where an uploaded video streams from.
export function footageVideoUrl(f: Footage): string | null {
  return f.videoPath ? withToken(`${BASE_URL}${f.videoPath}`) : null;
}

// Uploads a video file, reporting progress from 0 to 1. Uses XMLHttpRequest because fetch can't report
// upload progress, and a full game can take minutes to send.
export function uploadFootageOnServer(
  fixtureId: number,
  userId: number,
  title: string,
  file: { uri: string; name: string; type: string; blob?: Blob },
  onProgress: (fraction: number) => void,
): Promise<Footage> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${BASE_URL}/api/fixtures/${fixtureId}/footage/video?userId=${userId}&title=${encodeURIComponent(title)}`);
    if (authToken) xhr.setRequestHeader('Authorization', `Bearer ${authToken}`);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded / e.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve(JSON.parse(xhr.responseText) as Footage);
      else reject(new Error(xhr.responseText || `Upload failed (${xhr.status}).`));
    };
    xhr.onerror = () => reject(new Error(`Could not reach the server at ${BASE_URL}. Check your connection and try again.`));
    const form = new FormData();
    if (file.blob) form.append('file', file.blob, file.name);
    else form.append('file', { uri: file.uri, name: file.name, type: file.type } as unknown as Blob);
    xhr.send(form);
  });
}
