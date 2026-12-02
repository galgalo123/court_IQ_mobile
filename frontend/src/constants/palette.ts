// CourtIQ colours. Deep night-court base, basketball orange as the brand colour,
// and bright status colours that read well under arena lighting.
export const palette = {
  canvas: '#05060A',
  background: '#0A0B10',
  surface: '#13151D',
  raised: '#1C1F2A',
  border: '#272B38',
  borderStrong: '#363B4C',
  text: '#F5F6FA',
  muted: '#8C92A4',
  faint: '#5A6072',
  inverse: '#0A0B10',

  accent: '#FF6B1A',
  accentDeep: '#E2480B',
  accentSoft: 'rgba(255, 107, 26, 0.14)',
  accentGlow: 'rgba(255, 107, 26, 0.35)',
  violet: '#8B6CFF',
  violetSoft: 'rgba(139, 108, 255, 0.14)',

  success: '#2ED47A',
  successSoft: 'rgba(46, 212, 122, 0.14)',
  warning: '#FFB547',
  warningSoft: 'rgba(255, 181, 71, 0.14)',
  error: '#FF5A5F',
  errorSoft: 'rgba(255, 90, 95, 0.14)',
  info: '#4DA3FF',
  infoSoft: 'rgba(77, 163, 255, 0.14)',
} as const;

// Gradients, as [start, end] colour pairs for expo-linear-gradient.
export const gradients = {
  brand: ['#FF8A3D', '#FF5A1F', '#E8364F'],
  court: ['#2A1708', '#120C0A', '#0A0B10'],
  night: ['#1A1530', '#0E0E18', '#0A0B10'],
  card: ['#1C1F2A', '#13151D'],
  win: ['#1F5C3D', '#13151D'],
  live: ['#5C1F22', '#13151D'],
} as const;

// One fixed colour per person, picked from their name, for avatars.
const AVATAR_COLOURS = [
  ['#FF8A3D', '#E8364F'],
  ['#8B6CFF', '#4D7BFF'],
  ['#2ED47A', '#1A9E8F'],
  ['#4DA3FF', '#7B5CFF'],
  ['#FFB547', '#FF6B1A'],
  ['#FF5A9E', '#8B6CFF'],
] as const;

export function avatarGradient(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) | 0;
  return AVATAR_COLOURS[Math.abs(hash) % AVATAR_COLOURS.length];
}
