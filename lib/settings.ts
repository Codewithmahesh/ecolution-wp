import { readJson, writeJson } from './store';
import { isTimeZone, minutesOf } from './schedule';

export interface Settings { dailyCap: number; windowStart: string; windowEnd: string; timezone: string }
const sysTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
export const defaults = (): Settings => ({ dailyCap: 200, windowStart: '00:00', windowEnd: '24:00', timezone: sysTz() });

export const settings = {
  get: (): Settings => ({ ...defaults(), ...readJson<Partial<Settings>>('settings.json', {}) }),
  set(p: Partial<Settings>): Settings {
    const cur = settings.get();
    const n = { ...cur };
    if (p.dailyCap !== undefined) n.dailyCap = Math.min(2000, Math.max(1, Math.round(+p.dailyCap) || cur.dailyCap));
    if (p.windowStart !== undefined && minutesOf(p.windowStart) !== null) n.windowStart = p.windowStart;
    if (p.windowEnd !== undefined && minutesOf(p.windowEnd) !== null) n.windowEnd = p.windowEnd;
    if (p.timezone !== undefined && isTimeZone(p.timezone)) n.timezone = p.timezone;
    if ((minutesOf(n.windowEnd) ?? 1440) <= (minutesOf(n.windowStart) ?? 0)) return cur; // invalid window: keep old
    writeJson('settings.json', n);
    return n;
  },
};
