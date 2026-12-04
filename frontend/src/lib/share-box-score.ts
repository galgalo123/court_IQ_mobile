import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { minutes, pct, type BoxScore, type PlayerBox, type TeamBox } from '@/features/game/boxscore';

// Turns a game's box score into a one-page PDF and opens the share sheet (WhatsApp, email, Files...).
// On the web it opens the browser's print dialog, where "Save as PDF" is one of the options.

type Args = {
  teamName: string;
  opponentName: string;
  league: string;
  when: string;
  box: BoxScore;
  tracksOpp: boolean;
  nameOf: (id: number | null) => string;
  oppNameOf: (id: number | null) => string;
};

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function table(title: string, players: PlayerBox[], team: TeamBox, nameOf: (id: number | null) => string, accent: string) {
  const rows = players
    .map((p) => `<tr><td class="name">${esc(nameOf(p.playerId))}</td><td>${p.min > 0 ? minutes(p.min) : '—'}</td><td class="pts">${p.pts}</td>
      <td>${p.oreb + p.dreb}</td><td>${p.ast}</td><td>${p.stl}</td><td>${p.blk}</td><td>${p.tov}</td><td>${p.pf}</td>
      <td>${p.fgm}-${p.fga}</td><td>${p.tpm}-${p.tpa}</td><td>${p.ftm}-${p.fta}</td><td>${p.plusMinus > 0 ? '+' : ''}${p.plusMinus}</td></tr>`)
    .join('');
  return `<h2 style="color:${accent}">${esc(title)}</h2>
  <table><thead><tr><th class="name">Player</th><th>MIN</th><th>PTS</th><th>REB</th><th>AST</th><th>STL</th><th>BLK</th><th>TO</th><th>PF</th><th>FG</th><th>3PT</th><th>FT</th><th>+/-</th></tr></thead>
  <tbody>${rows}<tr class="total"><td class="name">Team</td><td></td><td class="pts">${team.pts}</td><td>${team.oreb + team.dreb}</td><td>${team.ast}</td><td>${team.stl}</td><td>${team.blk}</td><td>${team.tov}</td><td>${team.pf}</td>
  <td>${team.fgm}-${team.fga}</td><td>${team.tpm}-${team.tpa}</td><td>${team.ftm}-${team.fta}</td><td></td></tr></tbody></table>
  <p class="pcts">FG ${pct(team.fgm, team.fga)} · 3PT ${pct(team.tpm, team.tpa)} · FT ${pct(team.ftm, team.fta)}</p>`;
}

export function boxScoreHtml(a: Args): string {
  const quarters = a.box.periods
    .map((q) => `<td>${q.us}–${q.opp}</td>`)
    .join('');
  const heads = a.box.periods.map((q) => `<th>${q.period > 4 ? `OT${q.period > 5 ? q.period - 4 : ''}` : `Q${q.period}`}</th>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    body { font-family: -apple-system, Helvetica, Arial, sans-serif; color: #14161E; margin: 24px; }
    .head { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #FF6B1A; padding-bottom: 10px; }
    .score { font-size: 34px; font-weight: 900; } .meta { color: #5A6072; font-size: 12px; }
    h2 { font-size: 15px; margin: 18px 0 6px; } table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th { text-align: center; color: #5A6072; font-weight: 700; border-bottom: 1px solid #D5D8E0; padding: 4px 2px; }
    td { text-align: center; padding: 4px 2px; border-bottom: 1px solid #EEF0F4; } .name { text-align: left; }
    .pts { font-weight: 800; } .total td { font-weight: 800; border-top: 1px solid #D5D8E0; }
    .pcts { color: #5A6072; font-size: 11px; margin: 4px 0 0; } .q { width: auto; margin-top: 10px; } .q td, .q th { padding: 3px 10px; }
    .foot { margin-top: 18px; color: #8A8F9C; font-size: 10px; }
  </style></head><body>
    <div class="head"><div><div class="meta">${esc(a.league)} · ${esc(a.when)}</div>
      <div class="score">${esc(a.teamName)} ${a.box.usScore} – ${a.box.oppScore} ${esc(a.opponentName)}</div></div>
      <div class="meta">CourtIQ box score</div></div>
    <table class="q"><thead><tr><th></th>${heads}</tr></thead><tbody><tr><td class="name">${esc(a.teamName)} – ${esc(a.opponentName)}</td>${quarters}</tr></tbody></table>
    ${table(a.teamName, a.box.players, a.box.team, a.nameOf, '#C2480A')}
    ${a.tracksOpp ? table(a.opponentName, a.box.oppPlayers, a.box.oppTeam, a.oppNameOf, '#2B6CB0') : ''}
    <p class="foot">Recorded live with CourtIQ.</p>
  </body></html>`;
}

export async function shareBoxScore(a: Args) {
  const html = boxScoreHtml(a);
  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
    return;
  }
  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: `${a.teamName} vs ${a.opponentName}` });
  } else {
    await Print.printAsync({ uri });
  }
}
