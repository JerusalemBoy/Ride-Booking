export const money = (minor: number | null | undefined, currency = 'INR') =>
  minor == null ? '–' : new Intl.NumberFormat('en-IN', { style: 'currency', currency, minimumFractionDigits: minor % 100 ? 2 : 0 }).format(minor / 100);
export const count = (n: number | null | undefined) => (n == null ? '–' : new Intl.NumberFormat('en-IN').format(n));
export const when = (t: string | null | undefined) => (t ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date(t)) : '–');
export const day = (t: string | null | undefined) => (t ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date(t)) : '–');
export const km = (m: number) => `${(m / 1000).toFixed(1)} km`;
export const words = (s: string) => { const t = s.replaceAll('_', ' '); return t.charAt(0).toUpperCase() + t.slice(1); };
export const STATUS: Record<string, { label: string; tone: 'good' | 'warn' | 'bad' | 'info' | 'plain' }> = {
  requested: { label: 'Scheduled', tone: 'info' }, searching: { label: 'Finding a driver', tone: 'warn' }, driver_assigned: { label: 'Driver assigned', tone: 'info' }, driver_approaching: { label: 'Driver on the way', tone: 'info' },
  driver_arrived: { label: 'Driver at pickup', tone: 'info' }, otp_verified: { label: 'Code checked', tone: 'info' }, ride_started: { label: 'Trip started', tone: 'info' }, in_progress: { label: 'On trip', tone: 'info' },
  completed: { label: 'Completed', tone: 'good' }, payment_pending: { label: 'Payment due', tone: 'warn' }, payment_completed: { label: 'Paid', tone: 'good' }, cancelled: { label: 'Cancelled', tone: 'plain' }, disputed: { label: 'Disputed', tone: 'bad' }, refunded: { label: 'Refunded', tone: 'plain' },
  incomplete: { label: 'Incomplete', tone: 'plain' }, pending: { label: 'Waiting for review', tone: 'warn' }, approved: { label: 'Approved', tone: 'good' }, rejected: { label: 'Rejected', tone: 'bad' }, suspended: { label: 'Suspended', tone: 'bad' }, active: { label: 'Active', tone: 'good' },
  open: { label: 'Open', tone: 'bad' }, acknowledged: { label: 'Being handled', tone: 'warn' }, resolved: { label: 'Resolved', tone: 'good' }, paid: { label: 'Paid', tone: 'good' },
};
