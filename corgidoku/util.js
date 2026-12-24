// Small helpers for dates, times, numbers and words. Pure functions (no DOM, no storage).

// Text into HTML, safely.
export const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// ---------- dates ----------
const pad = (x) => String(x).padStart(2, '0');
export const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const addDays = (iso, k) => new Date(Date.parse(iso + 'T00:00:00Z') + k * 864e5).toISOString().slice(0, 10);
export const pretty = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
export const clock = (s) => `${Math.floor(s / 60)}:${pad(Math.floor(s % 60))}`;
// "Mon", "Dec 24"
export const dayShort = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString(undefined, { weekday: 'short', timeZone: 'UTC' });
export const dayMonth = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
// The phone's local time, 'YYYY-MM-DDTHH:MM:SS' (one Date, so the date and time always agree).
export const nowLocal = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
// Tenths of a second as a race time: 1:12.4
export const tclock = (tenths) => { const t = Math.max(0, Math.round(tenths)); return `${Math.floor(t / 600)}:${pad(Math.floor((t % 600) / 10))}.${t % 10}`; };

// ---------- numbers and words ----------
export const pct = (x) => (x == null ? '–' : `${Math.round(x * 100)}%`);
export const one = (x) => (x == null ? '–' : (Math.round(x * 10) / 10).toLocaleString('en-US'));
export const signed = (d) => `${d < 0 ? '−' : '+'}${clock(Math.abs(d))}`;
export const plural = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`;
export const andList = (a) => (a.length < 3 ? a.join(' and ') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
export const fmtN = (n) => Number(n).toLocaleString('en-US');
