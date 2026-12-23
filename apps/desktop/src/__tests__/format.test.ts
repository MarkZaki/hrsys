import { afterEach, describe, expect, it } from 'vitest';
import i18n from '../i18n';
import { formatDateTime, formatMoney, formatNumber, formatTime } from '../format';

afterEach(async () => { await i18n.changeLanguage('en'); });

describe('locale-aware display formatting', () => {
  it('formats money, numbers, and times with the selected language', async () => {
    await i18n.changeLanguage('en');
    expect(formatMoney(1234.5, 'EGP')).toContain('1,234.5');
    expect(formatNumber(1234)).toBe('1,234');
    expect(formatTime('2026-12-23T09:05:00')).toMatch(/09:05/);
    await i18n.changeLanguage('ar');
    expect(formatNumber(1234)).toMatch(/[٠-٩]/);
    expect(formatMoney(1234.5, 'EGP')).toMatch(/[٠-٩]/);
    const localStorageStub = { getItem: () => 'western' };
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: localStorageStub });
    expect(formatNumber(1234)).toBe('1,234');
    delete (globalThis as { localStorage?: Storage }).localStorage;
  });

  it('formats date and time using the locale selected in preferences', async () => {
    await i18n.changeLanguage('fr');
    const french = formatDateTime('2026-12-23T09:05:00Z');
    await i18n.changeLanguage('en');
    const english = formatDateTime('2026-12-23T09:05:00Z');
    expect(french).not.toBe(english);
  });

  it('uses locale-specific plural categories, including Arabic dual and few forms', async () => {
    await i18n.changeLanguage('en');
    expect(i18n.t('conflictMinutes', { count: 1 })).toContain('1 minute');
    expect(i18n.t('conflictMinutes', { count: 2 })).toContain('2 minutes');
    await i18n.changeLanguage('ar');
    expect(i18n.t('conflictMinutes', { count: 2 })).toContain('دقيقتان');
    expect(i18n.t('conflictMinutes', { count: 4 })).toContain('دقائق');
  });
});
