import i18n from './i18n';

const locale = () => i18n.language === 'ar' ? (globalThis.localStorage?.getItem('hr-digits') === 'western' ? 'ar-EG-u-nu-latn' : 'ar-EG') : i18n.language === 'fr' ? 'fr-FR' : 'en-GB';

export const formatNumber = (value: number, options?: Intl.NumberFormatOptions) => new Intl.NumberFormat(locale(), options).format(value);
export const formatMoney = (value: number, currency: string) => new Intl.NumberFormat(locale(), { style: 'currency', currency, maximumFractionDigits: 2 }).format(value);
export const formatDateTime = (value: string | Date) => new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
export const formatDate = (value: string | Date) => new Intl.DateTimeFormat(locale(), { dateStyle: 'medium' }).format(new Date(value));
export const formatTime = (value: string | Date) => new Intl.DateTimeFormat(locale(), { hour: '2-digit', minute: '2-digit' }).format(new Date(value));
