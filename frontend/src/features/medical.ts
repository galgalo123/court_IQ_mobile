import type { Tone } from '@/components/kit';
import type { AvailabilityStatus, OutUnit, Severity } from '@/lib/api';

export const STATUS_INFO: Record<AvailabilityStatus, { label: string; tone: Tone; body: string }> = {
  AVAILABLE: { label: 'Available', tone: 'success', body: 'Cleared for training and games.' },
  RESTRICTED: { label: 'Restricted', tone: 'warning', body: 'Can train with limits set by the doctor.' },
  RECOVERING: { label: 'Recovering', tone: 'info', body: 'Rehab only. Not available for games.' },
  OUT: { label: 'Out', tone: 'error', body: 'Injured. Can’t train or play until the doctor clears them.' },
};

// Statuses that keep a player out of a game's line-up.
export function cannotPlay(status: AvailabilityStatus) {
  return status === 'OUT' || status === 'RECOVERING';
}

export const BODY_PARTS = [
  'Ankle', 'Knee', 'Hamstring', 'Groin', 'Calf', 'Thigh', 'Back', 'Shoulder',
  'Wrist / hand', 'Finger', 'Foot', 'Hip', 'Head / concussion', 'Elbow', 'Other',
];

export const SEVERITIES: { value: Severity; label: string; tone: Tone }[] = [
  { value: 'MINOR', label: 'Minor', tone: 'success' },
  { value: 'MODERATE', label: 'Moderate', tone: 'warning' },
  { value: 'SEVERE', label: 'Severe', tone: 'error' },
];

export const UNITS: { value: OutUnit; label: string }[] = [
  { value: 'DAYS', label: 'Days' },
  { value: 'WEEKS', label: 'Weeks' },
  { value: 'MONTHS', label: 'Months' },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Dates are calendar days (YYYY-MM-DD) in the phone's own time zone.
export function toDateString(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function fromDateString(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

// "12 Dec 2026"
export function formatDate(s: string | null | undefined): string {
  if (!s) return '—';
  const d = fromDateString(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

// The return date for an injury date plus an expected time out.
export function addTimeOut(from: string, amount: number, unit: OutUnit): string {
  const d = fromDateString(from);
  if (unit === 'DAYS') d.setDate(d.getDate() + amount);
  if (unit === 'WEEKS') d.setDate(d.getDate() + amount * 7);
  if (unit === 'MONTHS') d.setMonth(d.getMonth() + amount);
  return toDateString(d);
}

// "in 5 days", "today", "3 days ago"
export function relativeDays(s: string | null): string {
  if (!s) return '';
  const today = fromDateString(toDateString(new Date()));
  const days = Math.round((fromDateString(s).getTime() - today.getTime()) / 86400000);
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days === -1) return 'yesterday';
  return days > 0 ? `in ${days} days` : `${-days} days ago`;
}

// The calendar day `days` from today, as YYYY-MM-DD.
export function dayFromToday(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toDateString(d);
}
