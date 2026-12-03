// Phone numbers are stored in international form, digits only (254712345678, 447911123456), matching the
// server. Most users are in Kenya, so Kenya is the default, but international players pick their country.

export type Country = { code: string; dial: string; name: string; flag: string; example: string };

// East Africa first, then countries that international players in Kenya often come from.
export const COUNTRIES: Country[] = [
  { code: 'KE', dial: '254', name: 'Kenya', flag: '🇰🇪', example: '712 345 678' },
  { code: 'UG', dial: '256', name: 'Uganda', flag: '🇺🇬', example: '772 123 456' },
  { code: 'TZ', dial: '255', name: 'Tanzania', flag: '🇹🇿', example: '712 345 678' },
  { code: 'RW', dial: '250', name: 'Rwanda', flag: '🇷🇼', example: '788 123 456' },
  { code: 'BI', dial: '257', name: 'Burundi', flag: '🇧🇮', example: '79 123 456' },
  { code: 'SS', dial: '211', name: 'South Sudan', flag: '🇸🇸', example: '912 345 678' },
  { code: 'ET', dial: '251', name: 'Ethiopia', flag: '🇪🇹', example: '911 234 567' },
  { code: 'SO', dial: '252', name: 'Somalia', flag: '🇸🇴', example: '61 234 5678' },
  { code: 'CD', dial: '243', name: 'DR Congo', flag: '🇨🇩', example: '991 234 567' },
  { code: 'NG', dial: '234', name: 'Nigeria', flag: '🇳🇬', example: '802 123 4567' },
  { code: 'GH', dial: '233', name: 'Ghana', flag: '🇬🇭', example: '24 123 4567' },
  { code: 'CM', dial: '237', name: 'Cameroon', flag: '🇨🇲', example: '6 71 23 45 67' },
  { code: 'SN', dial: '221', name: 'Senegal', flag: '🇸🇳', example: '70 123 45 67' },
  { code: 'EG', dial: '20', name: 'Egypt', flag: '🇪🇬', example: '100 123 4567' },
  { code: 'ZA', dial: '27', name: 'South Africa', flag: '🇿🇦', example: '71 123 4567' },
  { code: 'US', dial: '1', name: 'United States / Canada', flag: '🇺🇸', example: '202 555 0143' },
  { code: 'GB', dial: '44', name: 'United Kingdom', flag: '🇬🇧', example: '7911 123456' },
  { code: 'FR', dial: '33', name: 'France', flag: '🇫🇷', example: '6 12 34 56 78' },
  { code: 'DE', dial: '49', name: 'Germany', flag: '🇩🇪', example: '1512 3456789' },
  { code: 'ES', dial: '34', name: 'Spain', flag: '🇪🇸', example: '612 34 56 78' },
  { code: 'IN', dial: '91', name: 'India', flag: '🇮🇳', example: '81234 56789' },
  { code: 'CN', dial: '86', name: 'China', flag: '🇨🇳', example: '131 2345 6789' },
  { code: 'AU', dial: '61', name: 'Australia', flag: '🇦🇺', example: '412 345 678' },
];

export const DEFAULT_COUNTRY = COUNTRIES[0];

// The full number for a country and what the person typed: the leading 0 of a local number is dropped,
// and a number typed with its own + code is used as it is.
export function fullNumber(country: Country, typed: string): string {
  const trimmed = typed.trim();
  const digits = trimmed.replace(/[^0-9]/g, '');
  if (trimmed.startsWith('+')) return digits;
  if (digits.startsWith('00')) return digits.slice(2);
  return country.dial + digits.replace(/^0+/, '');
}

// Same rules as the server: Kenyan mobiles exactly, other countries 8 to 15 digits with the code.
export function isValidPhone(full: string): boolean {
  if (full.startsWith('254')) return /^254[17][0-9]{8}$/.test(full);
  return /^[1-9][0-9]{7,14}$/.test(full);
}

// For screens that take a free-typed number (sign-in): 0712... is read as Kenyan.
export function normalizePhone(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '');
  if (raw.trim().startsWith('+')) return digits;
  if (digits.startsWith('00')) return digits.slice(2);
  return digits.length === 10 && digits.startsWith('0') ? `254${digits.slice(1)}` : digits;
}

export function isValidKenyanPhone(raw: string): boolean {
  return /^254[17][0-9]{8}$/.test(normalizePhone(raw));
}
