import type { Peak } from './types';

export const money = (minor: number, currency = 'INR') => {
  const digits = new Intl.NumberFormat('en-IN', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
  const value = minor / 10 ** digits;
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency, minimumFractionDigits: Number.isInteger(value) ? 0 : digits }).format(value);
};
export const km = (metres: number) => `${(metres / 1000).toFixed(metres % 1000 ? 1 : 0)} km`;
export const minutes = (seconds: number) => (seconds >= 5400 ? `${(seconds / 3600).toFixed(1)} hours` : `${Math.max(1, Math.round(seconds / 60))} min`);
export const date = (iso: string) => new Intl.DateTimeFormat('en-IN', { dateStyle: 'long', timeZone: 'Asia/Kolkata' }).format(new Date(iso));
const clock = (t: string) => { const [h, m] = t.split(':').map(Number) as [number, number]; return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`; };
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const peakTime = (p: Peak) => {
  const d = p.days.join() === '1,2,3,4,5' ? 'Monday to Friday' : p.days.length === 7 ? 'every day' : p.days.map((n) => DAYS[n]).join(', ');
  return `${d}, ${clock(p.starts_at)} to ${clock(p.ends_at)}`;
};
