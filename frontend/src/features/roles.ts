// The four kinds of account. The manager creates the team and records live stats.
export type Role = 'Manager' | 'Player' | 'Coach' | 'Medical';

// Roles people can pick when they join with the team code. Each team has one manager.
export const JOIN_ROLES: Role[] = ['Player', 'Coach', 'Medical'];

export const ROLE_LABEL: Record<Role, string> = {
  Manager: 'Team manager',
  Player: 'Player',
  Coach: 'Head coach',
  Medical: 'Team doctor',
};

export const ROLE_COPY: Record<Role, string> = {
  Manager: 'Run the team, schedule games and record live stats.',
  Player: 'See your stats, games and availability.',
  Coach: 'Follow team form, fixtures and player stats.',
  Medical: 'Record injuries and clear players to return.',
};

// The names the server uses, and the reverse mapping.
export const SERVER_ROLE: Record<Role, string> = {
  Manager: 'MANAGER',
  Player: 'PLAYER',
  Coach: 'COACH',
  Medical: 'MEDICAL',
};

export const APP_ROLE: Record<string, Role> = {
  MANAGER: 'Manager',
  PLAYER: 'Player',
  COACH: 'Coach',
  MEDICAL: 'Medical',
};
