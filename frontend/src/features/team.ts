import type { TeamGender } from './league';

export type Team = {
  id: string;
  name: string;
  gender: TeamGender;
  // A team can play in more than one league, for example the KBF Premier League and KUSA.
  leagueIds: string[];
  country: string;
  city: string;
  homeVenue: string;
};
