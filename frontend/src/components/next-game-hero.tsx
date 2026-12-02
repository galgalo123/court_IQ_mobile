import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Avatar, Badge, GradientButton, HeroCard, Ionicons } from '@/components/kit';
import { gradients, palette } from '@/constants/palette';
import { usePhotos } from '@/contexts/photos-context';
import { formatWhen, HOME_AWAY_LABEL } from '@/features/fixtures';
import { leagueName } from '@/features/league';
import type { Fixture } from '@/lib/api';
import { openGame } from '@/lib/navigation';

function useNow(intervalMs: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

function countdown(ms: number) {
  const total = Math.max(0, Math.floor(ms / 60000));
  return { days: Math.floor(total / 1440), hours: Math.floor((total % 1440) / 60), mins: total % 60 };
}

// The big card at the top of Home: who's next, where, and how long until tip-off.
export function NextGameHero({ fixture, teamName, action }: { fixture: Fixture; teamName: string; action?: ReactNode }) {
  const now = useNow(30000);
  const photos = usePhotos();
  const live = fixture.status === 'LIVE';
  const left = new Date(fixture.startsAt).getTime() - now;
  const { days, hours, mins } = countdown(left);

  return (
    <HeroCard colors={live ? gradients.live : gradients.court}>
      <View style={styles.top}>
        {live ? <Badge label="LIVE NOW" tone="error" dot /> : <Badge label="NEXT GAME" tone="accent" icon="flash" />}
        <Text style={styles.league}>{leagueName(fixture.leagueId).toUpperCase()}</Text>
      </View>

      <View style={styles.matchup}>
        <View style={styles.side}>
          <Avatar name={teamName} size={58} uri={photos.teamLogo} square={!!photos.teamLogo} />
          <Text style={styles.team} numberOfLines={2}>
            {teamName}
          </Text>
        </View>
        <View style={styles.vsWrap}>
          <Text style={styles.vs}>{fixture.homeAway === 'AWAY' ? '@' : 'VS'}</Text>
        </View>
        <View style={styles.side}>
          <Avatar name={fixture.opponent} size={58} />
          <Text style={styles.team} numberOfLines={2}>
            {fixture.opponent}
          </Text>
        </View>
      </View>

      {!live && left > 0 ? (
        <View style={styles.countdown}>
          <Unit value={days} label="DAYS" />
          <Text style={styles.colon}>:</Text>
          <Unit value={hours} label="HRS" />
          <Text style={styles.colon}>:</Text>
          <Unit value={mins} label="MIN" />
        </View>
      ) : null}

      <View style={styles.metaRow}>
        <Ionicons name="calendar-outline" size={14} color={palette.muted} />
        <Text style={styles.meta}>{formatWhen(fixture.startsAt)}</Text>
      </View>
      <View style={styles.metaRow}>
        <Ionicons name="location-outline" size={14} color={palette.muted} />
        <Text style={styles.meta} numberOfLines={1}>
          {fixture.location || 'Venue to be confirmed'} · {HOME_AWAY_LABEL[fixture.homeAway]}
        </Text>
      </View>

      {action ? (
        <View style={styles.action}>{action}</View>
      ) : live ? (
        <View style={styles.action}>
          <GradientButton label="Watch live" icon="eye" onPress={() => openGame(fixture.id)} />
        </View>
      ) : null}
    </HeroCard>
  );
}

function Unit({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.unit}>
      <Text style={styles.unitValue}>{value.toString().padStart(2, '0')}</Text>
      <Text style={styles.unitLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  league: { color: palette.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  matchup: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 6 },
  side: { flex: 1, alignItems: 'center', gap: 8 },
  team: { color: palette.text, fontSize: 15, fontWeight: '800', textAlign: 'center' },
  vsWrap: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.06)', alignItems: 'center', justifyContent: 'center' },
  vs: { color: palette.accent, fontSize: 14, fontWeight: '900' },
  countdown: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start', gap: 6, backgroundColor: 'rgba(0,0,0,0.25)', borderRadius: 18, paddingVertical: 12 },
  unit: { alignItems: 'center', minWidth: 56 },
  unitValue: { color: palette.text, fontSize: 30, fontWeight: '900', fontVariant: ['tabular-nums'], letterSpacing: -0.5 },
  unitLabel: { color: palette.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  colon: { color: palette.faint, fontSize: 26, fontWeight: '800', lineHeight: 34 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  meta: { color: palette.muted, fontSize: 13, flexShrink: 1 },
  action: { marginTop: 6 },
});
