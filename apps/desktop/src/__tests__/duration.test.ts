import { describe, expect, it } from 'vitest';
import { formatDuration, parseDuration } from '../duration';

describe('duration conversion and formatting', () => {
  it.each([
    [0, 'minutes', 0], [112, 'hours', 1.87], [120, 'days', 0.25], [90, 'clock', '1:30'],
  ] as const)('formats %s minutes in %s', (minutes, unit, expected) => {
    const formatted = formatDuration(minutes, unit, 480, 2);
    expect(unit === 'clock' ? formatted : Number(formatted)).toBe(expected);
  });
  it.each([
    ['1.5', 'hours', 90], ['0.25', 'days', 120], ['1:30', 'clock', 90], ['bad', 'minutes', null], ['1:60', 'clock', null],
  ] as const)('parses %s %s', (value, unit, expected) => {
    expect(parseDuration(value, unit, 480)).toBe(expected);
  });
});
