import { formatNumber } from './format';

export type DurationUnit = 'minutes' | 'hours' | 'days' | 'clock';
export const DURATION_UNITS: DurationUnit[] = ['minutes', 'hours', 'days', 'clock'];
const storageKey = (screen: string) => `tickin-duration-unit:${screen}`;
export function getDurationUnit(screen: string): DurationUnit {
  const selected = localStorage.getItem(storageKey(screen)) || localStorage.getItem('tickin-duration-unit') || 'minutes';
  return DURATION_UNITS.includes(selected as DurationUnit) ? selected as DurationUnit : 'minutes';
}
export function setDurationUnit(screen: string, unit: DurationUnit) {
  localStorage.setItem(storageKey(screen), unit);
}
export function formatDuration(minutes: number, unit: DurationUnit, workingDayMinutes = 480, decimals = 2): string {
  if (!Number.isFinite(minutes)) return '—';
  if (unit === 'clock') {
    const sign = minutes < 0 ? '−' : '';
    const absolute = Math.abs(Math.round(minutes));
    return `${sign}${Math.floor(absolute / 60)}:${String(absolute % 60).padStart(2, '0')}`;
  }
  if (unit === 'hours') return formatNumber(minutes / 60, { maximumFractionDigits: decimals, minimumFractionDigits: decimals });
  if (unit === 'days') return formatNumber(minutes / Math.max(1, workingDayMinutes), { maximumFractionDigits: decimals, minimumFractionDigits: decimals });
  return formatNumber(Math.round(minutes));
}
export function parseDuration(value: string, unit: DurationUnit, workingDayMinutes = 480): number | null {
  if (unit === 'clock') {
    const match = /^(-?)(\d+):([0-5]\d)$/.exec(value.trim());
    if (!match) return null;
    const amount = Number(match[2]) * 60 + Number(match[3]);
    return match[1] ? -amount : amount;
  }
  const normalized = value.trim().replace(',', '.');
  if (!normalized || !/^-?\d+(?:\.\d+)?$/.test(normalized)) return null;
  const amount = Number(normalized);
  const minutes = unit === 'hours' ? amount * 60 : unit === 'days' ? amount * workingDayMinutes : amount;
  return Number.isFinite(minutes) ? Math.round(minutes) : null;
}
