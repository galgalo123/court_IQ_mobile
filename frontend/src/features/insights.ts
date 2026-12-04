import type { PlayerSeason, SeasonSummary, Totals } from './season';

// Performance insights: plain rules over a player's season numbers that point out what to work on and
// what they do well, each with drills from a small library. Every insight says which number triggered it,
// so a player (or an examiner) can see why the advice was given. Thresholds are deliberately simple and
// only fire once there is enough data to mean something.

export type Drill = { name: string; focus: string; how: string; reps: string };

export type Insight = {
  id: string;
  kind: 'work-on' | 'strength';
  title: string;
  why: string; // the evidence, e.g. "Free throws: 9 of 17 (53%) over 3 games"
  advice: string;
  drills: Drill[];
};

export const DRILLS: Record<string, Drill> = {
  ftRoutine: { name: 'Free-throw routine', focus: 'Free throws', how: 'Same routine every shot (dribbles, breath, eyes on the rim). Track makes out of 10 and log the best of three sets.', reps: '5 sets of 10, daily' },
  ftFatigue: { name: 'Tired free throws', focus: 'Free throws', how: 'Sprint baseline to baseline twice, then shoot two free throws. Game-like heart rate builds a routine that holds late in games.', reps: '10 rounds' },
  formShooting: { name: 'Form shooting', focus: 'Shooting technique', how: 'One hand, close to the rim, perfect follow-through. Step back one metre only after 8 of 10 swish.', reps: '50 makes before practice' },
  mikan: { name: 'Mikan drill', focus: 'Finishing at the rim', how: 'Alternate right- and left-hand layups under the basket without the ball touching the floor.', reps: '3 sets of 60 seconds' },
  spotUp: { name: 'Catch-and-shoot spot-ups', focus: '3-point volume', how: 'A partner passes from the paint; shoot from five spots around the arc. Count makes out of 25.', reps: '5 spots, 25 shots each' },
  closeoutShooting: { name: 'Elbow-to-arc ladder', focus: '3-point accuracy', how: 'Start at the elbow; move back a step after three makes in a row, back to the elbow after a miss.', reps: '15 minutes' },
  twoBall: { name: 'Two-ball dribbling', focus: 'Ball handling', how: 'Dribble two balls at once: same time, alternating, then high-low. Eyes up the whole time.', reps: '4 x 1 minute' },
  pressurePassing: { name: 'Pressure passing', focus: 'Decisions under pressure', how: 'Two defenders trap the ball handler, who must find the open teammate within three seconds.', reps: '10 possessions' },
  shell: { name: 'Shell drill', focus: 'Team defence and positioning', how: '4-on-4 with the offence passing around the perimeter; defenders jump to the ball on every pass.', reps: '3 x 3 minutes' },
  closeout: { name: 'Closeouts without fouling', focus: 'Defending without fouling', how: 'Sprint to a shooter, short choppy steps for the last metre, hands high, no reaching.', reps: '20 closeouts' },
  boxOut: { name: 'Box-out battles', focus: 'Rebounding', how: 'Coach shoots; defenders must make contact and hold their man for two seconds before chasing the ball.', reps: '3 x 10 shots' },
  conditioning: { name: 'Game-pace conditioning', focus: 'Staying strong late in games', how: '17s (sideline to sideline 17 times in a minute), rest a minute, repeat.', reps: '4 rounds' },
};

const pct = (made: number, att: number) => (att === 0 ? 0 : made / att);
const pctText = (made: number, att: number) => `${made} of ${att} (${Math.round(pct(made, att) * 100)}%)`;
const per = (n: number, gp: number) => (gp === 0 ? 0 : n / gp);
const one = (n: number) => n.toFixed(1);
const reb = (t: Totals) => t.oreb + t.dreb;
const games = (gp: number) => `${gp} game${gp === 1 ? '' : 's'}`;

// Team per-game averages for comparison (players who played).
function teamAverage(summary: SeasonSummary, f: (p: PlayerSeason) => number): number {
  const ps = summary.players.filter((p) => p.gp > 0);
  return ps.length ? ps.reduce((s, p) => s + f(p), 0) / ps.length : 0;
}

export function insightsFor(ps: PlayerSeason, summary: SeasonSummary): Insight[] {
  const t = ps.totals;
  const gp = ps.gp;
  if (gp === 0) return [];
  const out: Insight[] = [];
  const big = ps.player.position === 'CENTRE' || ps.player.position === 'POWER_FORWARD';

  // --- Things to work on
  if (t.fta >= 8 && pct(t.ftm, t.fta) < 0.65) {
    out.push({ id: 'ft', kind: 'work-on', title: 'Free throws', why: `Free throws: ${pctText(t.ftm, t.fta)} over ${games(gp)}`,
      advice: 'Free throws are free points. Most players can get above 70% with a fixed routine and daily reps.', drills: [DRILLS.ftRoutine, DRILLS.ftFatigue] });
  }
  if (t.fga >= 20 && pct(t.fgm, t.fga) < 0.4) {
    out.push({ id: 'fg', kind: 'work-on', title: 'Shooting efficiency', why: `Field goals: ${pctText(t.fgm, t.fga)}`,
      advice: 'Look for higher-percentage shots (layups, open catch-and-shoot) and rebuild a consistent shooting form.', drills: [DRILLS.formShooting, DRILLS.mikan] });
  }
  if (t.tpa >= 15 && pct(t.tpm, t.tpa) < 0.28) {
    out.push({ id: '3pt-low', kind: 'work-on', title: '3-point accuracy', why: `Threes: ${pctText(t.tpm, t.tpa)}`,
      advice: 'Under 28% from three costs the team possessions. Build range gradually from the elbow before taking more threes in games.', drills: [DRILLS.closeoutShooting, DRILLS.formShooting] });
  }
  const tov = per(t.tov, gp);
  if ((tov >= 3 && t.tov >= 5) || (t.ast + t.tov >= 8 && t.ast < t.tov)) {
    out.push({ id: 'tov', kind: 'work-on', title: 'Ball security', why: `${one(tov)} turnovers and ${one(per(t.ast, gp))} assists a game`,
      advice: 'Protect the ball: keep your eyes up, use your body to shield, and make the simple pass under pressure.', drills: [DRILLS.twoBall, DRILLS.pressurePassing] });
  }
  const fouledOut = ps.games.filter((g) => g.pf >= 5).length;
  const pf = per(t.pf, gp);
  if (fouledOut > 0 || (pf >= 3.5 && gp >= 2)) {
    out.push({ id: 'fouls', kind: 'work-on', title: 'Foul trouble', why: fouledOut > 0 ? `Fouled out of ${games(fouledOut)}; ${one(pf)} fouls a game` : `${one(pf)} fouls a game`,
      advice: 'Fouls take you off the court. Stay in front with your feet instead of reaching with your hands.', drills: [DRILLS.closeout, DRILLS.shell] });
  }
  if (big && gp >= 2 && per(reb(t), gp) < 5) {
    out.push({ id: 'reb', kind: 'work-on', title: 'Rebounding', why: `${one(per(reb(t), gp))} rebounds a game as a ${ps.player.position === 'CENTRE' ? 'centre' : 'power forward'}`,
      advice: 'Bigs are expected to own the glass. Find a body, make contact, then go to the ball.', drills: [DRILLS.boxOut] });
  }
  const last = ps.games.at(-1);
  if (gp >= 3 && last && last.min > 0) {
    const avgPts = per(t.pts, gp);
    if (avgPts >= 8 && last.pts < avgPts * 0.5) {
      out.push({ id: 'dip', kind: 'work-on', title: 'Bounce back', why: `${last.pts} points last game against a ${one(avgPts)} average`,
        advice: 'One quiet game happens. Review the film of that game and look at where your shots came from.', drills: [DRILLS.spotUp, DRILLS.conditioning] });
    }
  }

  // --- Strengths
  const ppg = per(t.pts, gp);
  const teamPpg = teamAverage(summary, (p) => per(p.totals.pts, p.gp));
  if (gp >= 2 && ppg >= 12 && ppg >= teamPpg * 1.5) {
    const high = ps.games.reduce((b, g) => (g.pts > b.pts ? g : b), ps.games[0]);
    out.push({ id: 'scorer', kind: 'strength', title: 'Go-to scorer', why: `${one(ppg)} points a game (team average ${one(teamPpg)}); season high ${high.pts} against ${high.opponent}`,
      advice: 'Defences will key on you. Keep scoring efficiently and use the attention to create for teammates.', drills: [DRILLS.pressurePassing] });
  }
  if (t.tpa >= 8 && pct(t.tpm, t.tpa) >= 0.38 && per(t.tpa, gp) <= 4) {
    out.push({ id: '3pt-more', kind: 'strength', title: 'Shoot more threes', why: `Threes: ${pctText(t.tpm, t.tpa)} on only ${one(per(t.tpa, gp))} attempts a game`,
      advice: 'You make them at an above-average rate. Look for the open three more often.', drills: [DRILLS.spotUp] });
  }
  if (t.fta >= 8 && pct(t.ftm, t.fta) >= 0.8) {
    out.push({ id: 'ft-good', kind: 'strength', title: 'Reliable at the line', why: `Free throws: ${pctText(t.ftm, t.fta)}`,
      advice: 'Attack the basket and draw fouls: you turn them into points.', drills: [DRILLS.mikan] });
  }
  if (per(t.ast, gp) >= 4 && t.ast >= 2 * Math.max(1, t.tov)) {
    out.push({ id: 'playmaker', kind: 'strength', title: 'Playmaker', why: `${one(per(t.ast, gp))} assists and ${one(tov)} turnovers a game`,
      advice: 'You create good shots for others and look after the ball. Keep pushing the pace.', drills: [DRILLS.pressurePassing] });
  }
  if (per(reb(t), gp) >= 7) {
    out.push({ id: 'glass', kind: 'strength', title: 'Owns the glass', why: `${one(per(reb(t), gp))} rebounds a game (${t.oreb} offensive)`,
      advice: 'Rebounds win possessions. Turn defensive boards into fast breaks with a quick outlet.', drills: [DRILLS.boxOut] });
  }
  if (gp >= 2 && t.plusMinus >= 10) {
    out.push({ id: 'impact', kind: 'strength', title: 'Team plays better with you', why: `+${t.plusMinus} while on court over ${games(gp)}`,
      advice: 'The scoreboard moves your way when you play. That is the strongest case for more minutes.', drills: [DRILLS.conditioning] });
  }

  const workOn = out.filter((i) => i.kind === 'work-on').slice(0, 3);
  const strengths = out.filter((i) => i.kind === 'strength').slice(0, 3);
  return [...workOn, ...strengths];
}
