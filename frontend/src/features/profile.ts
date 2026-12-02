export const POSITIONS = [
  { value: 'POINT_GUARD', short: 'PG', label: 'Point guard' },
  { value: 'SHOOTING_GUARD', short: 'SG', label: 'Shooting guard' },
  { value: 'SMALL_FORWARD', short: 'SF', label: 'Small forward' },
  { value: 'POWER_FORWARD', short: 'PF', label: 'Power forward' },
  { value: 'CENTRE', short: 'C', label: 'Centre' },
] as const;

export function positionLabel(value: string | null | undefined): string {
  return POSITIONS.find((p) => p.value === value)?.label ?? (value || '—');
}

export function positionShort(value: string | null | undefined): string {
  return POSITIONS.find((p) => p.value === value)?.short ?? '';
}
