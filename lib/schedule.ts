// When may a message go out? The engine and the on-screen forecast share this file,
// so what the forecast promises is what the engine does.

const formatters = new Map<string, Intl.DateTimeFormat>();
function formatter(tz: string): Intl.DateTimeFormat {
  let f = formatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
    formatters.set(tz, f);
  }
  return f;
}

export function isTimeZone(tz: unknown): tz is string {
  if (typeof tz !== 'string' || !tz) return false;
  try { formatter(tz); return true; } catch { return false; }
}

export function localParts(ts: number, tz: string) {
  const p = Object.fromEntries(formatter(tz).formatToParts(new Date(ts)).map((x) => [x.type, x.value]));
  return { y: +p.year, m: +p.month, d: +p.day, minutes: +p.hour * 60 + +p.minute, date: `${p.year}-${p.month}-${p.day}` };
}

/** UTC timestamp of a wall-clock minute on a local date. Two passes settle DST changes. */
export function toUtc(y: number, m: number, d: number, minutes: number, tz: string): number {
  const wanted = Date.UTC(y, m - 1, d, 0, minutes);
  let guess = wanted;
  for (let i = 0; i < 2; i++) {
    const p = localParts(guess, tz);
    guess += wanted - Date.UTC(p.y, p.m - 1, p.d, 0, p.minutes);
  }
  return guess;
}

export const minutesOf = (hhmm: string): number | null => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm ?? '');
  if (!m || +m[1] > 24 || +m[2] > 59) return null;
  const v = +m[1] * 60 + +m[2];
  return v <= 1440 ? v : null;
};

export const startOfDay = (ts: number, tz: string) => { const p = localParts(ts, tz); return toUtc(p.y, p.m, p.d, 0, tz); };
export const startOfNextDay = (ts: number, tz: string) => { const p = localParts(ts, tz); return toUtc(p.y, p.m, p.d + 1, 0, tz); };

export interface SendingHours { windowStart: string; windowEnd: string; timezone: string }

/** The earliest moment at or after `ts` that falls inside the sending hours. */
export function nextOpen(ts: number, { windowStart, windowEnd, timezone }: SendingHours): number {
  const from = minutesOf(windowStart) ?? 0;
  const to = minutesOf(windowEnd) ?? 1440;
  const p = localParts(ts, timezone);
  if (p.minutes < from) return toUtc(p.y, p.m, p.d, from, timezone);
  if (p.minutes >= to) return toUtc(p.y, p.m, p.d + 1, from, timezone);
  return ts;
}

export interface ForecastDay { date: string; count: number; from: number; to: number; fromMinute: number; toMinute: number }
export interface Forecast { days: ForecastDay[]; finishAt: number | null; complete: boolean }
interface ForecastInput extends SendingHours { count: number; perMinute: number; dailyCap: number; sentToday?: number; startAt?: number | null; now?: number }

/** Day-by-day forecast of a send. */
export function forecast({ count, perMinute, dailyCap, sentToday = 0, windowStart, windowEnd, timezone, startAt, now = Date.now() }: ForecastInput): Forecast {
  const gap = 60000 / perMinute;
  const win = { windowStart, windowEnd, timezone };
  const days: ForecastDay[] = [];
  let left = count;
  let t = Math.max(now, startAt ?? now);
  const today = localParts(now, timezone).date;
  while (left > 0 && days.length < 3650) {
    t = nextOpen(t, win);
    const p = localParts(t, timezone);
    const close = toUtc(p.y, p.m, p.d, minutesOf(windowEnd) ?? 1440, timezone);
    const room = Math.max(0, dailyCap - (p.date === today ? sentToday : 0));
    const n = Math.min(left, room, Math.ceil((close - t) / gap));
    if (n > 0) {
      const end = t + (n - 1) * gap;
      days.push({ date: p.date, count: n, from: t, to: end, fromMinute: p.minutes, toMinute: localParts(end, timezone).minutes });
      left -= n;
    }
    t = toUtc(p.y, p.m, p.d + 1, 0, timezone);
  }
  return { days, finishAt: days.at(-1)?.to ?? null, complete: left === 0 };
}
