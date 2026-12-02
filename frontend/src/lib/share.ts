import { Share } from 'react-native';

// Opens the phone's share sheet (WhatsApp, SMS, email...) with the team code and how to use it.
export function shareTeamCode(teamName: string, code: string) {
  Share.share({
    message: `Join ${teamName} on CourtIQ. Open the app, tap "Join with a team code" and enter: ${code}`,
  }).catch(() => {});
}
