import { DEFAULT_TIMEZONE } from '../clock';

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** `YYYY-MM-DD` e `HH:MM` de um instante, no fuso do negócio. */
export function localParts(
  ms: number,
  timeZone = DEFAULT_TIMEZONE,
): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(ms);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    time: `${get('hour')}:${get('minute')}`,
  };
}

export const toMinutes = (time: string): number =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

export function fromMinutes(total: number): string {
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T12:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}

export const weekdayOf = (date: string): number => new Date(`${date}T12:00:00Z`).getUTCDay();

export function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

export const isValidTime = (value: string): boolean => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

/** Instante (ms) em que um dia local começa, achado pelo deslocamento do fuso nesse dia. */
export function startOfLocalDay(date: string, timeZone = DEFAULT_TIMEZONE): number {
  const utcMidnight = Date.parse(`${date}T00:00:00Z`);
  for (let offset = -14; offset <= 14; offset += 1) {
    const candidate = utcMidnight - offset * HOUR;
    const parts = localParts(candidate, timeZone);
    if (parts.date === date && parts.time === '00:00') return candidate;
  }
  return utcMidnight;
}
