import { readJson, writeJson, contacts, logs, uid } from './store';
import { sendOne, Payload } from './sender';
import { normalizePhone, render } from './phone';
import { optouts } from './optout';
import { settings } from './settings';
import { nextOpen, startOfDay, forecast } from './schedule';

export interface Recipient {
  phone: string; name?: string; vars?: Record<string, string>;
  status: 'pending' | 'sent' | 'delivered' | 'read' | 'failed' | 'skipped';
  error?: string; msgId?: string; reply?: string;
}
export interface Campaign {
  id: string; name: string; createdAt: string; finishedAt?: string;
  status: 'running' | 'paused' | 'done' | 'cancelled';
  payload: Payload; minDelay: number; maxDelay: number; batchSize: number; batchPause: number;
  recipients: Recipient[];
}

const FILE = 'campaigns.json';
const g = globalThis as any;
g.__running ??= new Set<string>();

const all = () => readJson<Campaign[]>(FILE, []);
const save = (list: Campaign[]) => writeJson(FILE, list);
function update(c: Campaign) { const l = all(); const i = l.findIndex(x => x.id === c.id); if (i >= 0) l[i] = c; else l.unshift(c); save(l); }
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const rand = (a: number, b: number) => a + Math.random() * Math.max(0, b - a);
const DELIVERED = new Set(['sent', 'delivered', 'read']);

export function sentToday() {
  const s = settings.get();
  const start = startOfDay(Date.now(), s.timezone);
  return logs.all().filter(l => l.direction === 'out' && l.status !== 'failed' && Date.parse(l.at) >= start).length;
}

/** Day-by-day forecast using the same window/cap the sending loop obeys. */
export function forecastFor(count: number, minDelay: number, maxDelay: number, batchSize: number, batchPause: number) {
  const s = settings.get();
  const avg = (minDelay + maxDelay) / 2 + (batchSize ? batchPause / batchSize : 0);
  return { settings: s, sentToday: sentToday(), ...forecast({ count, perMinute: 60 / Math.max(1, avg), dailyCap: s.dailyCap, sentToday: sentToday(), windowStart: s.windowStart, windowEnd: s.windowEnd, timezone: s.timezone }) };
}

export const campaigns = {
  list: () => all().map(({ recipients, ...c }) => ({
    ...c, total: recipients.length,
    sent: recipients.filter(r => DELIVERED.has(r.status)).length,
    delivered: recipients.filter(r => r.status === 'delivered' || r.status === 'read').length,
    read: recipients.filter(r => r.status === 'read').length,
    replies: recipients.filter(r => r.reply).length,
    failed: recipients.filter(r => r.status === 'failed').length,
    skipped: recipients.filter(r => r.status === 'skipped').length,
  })),
  get: (id: string) => all().find(c => c.id === id),
  cancel(id: string) { const c = campaigns.get(id); if (c && (c.status === 'running' || c.status === 'paused')) { c.status = 'cancelled'; c.finishedAt = new Date().toISOString(); update(c); } },
  pause(id: string) { const c = campaigns.get(id); if (c?.status === 'running') { c.status = 'paused'; update(c); } },
  resume(id: string) { const c = campaigns.get(id); if (c?.status === 'paused') { c.status = 'running'; update(c); void campaigns.run(id); } },

  // Delivery receipts / replies coming from the webhook.
  receipt(msgId: string, status: 'delivered' | 'read') {
    const l = all();
    for (const c of l) {
      const r = c.recipients.find(x => x.msgId === msgId);
      if (!r) continue;
      if (status === 'read' || r.status === 'sent') { r.status = status; save(l); }
      return;
    }
  },
  reply(stanzaId: string, text: string) {
    const l = all();
    for (const c of l) { const r = c.recipients.find(x => x.msgId === stanzaId); if (r) { r.reply = text; save(l); return; } }
  },

  create(input: { name: string; payload: Payload; recipients: { phone: string; name?: string; vars?: Record<string, string> }[]; minDelay?: number; maxDelay?: number; batchSize?: number; batchPause?: number }) {
    const seen = new Set<string>();
    const recipients: Recipient[] = [];
    for (const r of input.recipients) {
      const phone = normalizePhone(r.phone);
      if (!phone) { recipients.push({ ...r, phone: r.phone, status: 'skipped', error: 'Invalid number' }); continue; }
      if (seen.has(phone)) continue;
      seen.add(phone);
      if (optouts.has(phone)) { recipients.push({ phone, name: r.name, status: 'skipped', error: 'Opted out' }); continue; }
      recipients.push({ phone, name: r.name, vars: r.vars, status: 'pending' });
    }
    const c: Campaign = {
      id: uid(), name: input.name || 'Campaign', createdAt: new Date().toISOString(), status: 'running',
      payload: input.payload,
      minDelay: Math.max(1, input.minDelay ?? 5), maxDelay: Math.max(input.minDelay ?? 5, input.maxDelay ?? 12),
      batchSize: Math.max(0, input.batchSize ?? 20), batchPause: Math.max(0, input.batchPause ?? 60),
      recipients,
    };
    update(c);
    void campaigns.run(c.id);
    return c;
  },

  // Resume campaigns left "running" after a server restart.
  resumeAll() { for (const c of all()) if (c.status === 'running') void campaigns.run(c.id); },

  async run(id: string) {
    if (g.__running.has(id)) return;
    g.__running.add(id);
    const live = () => campaigns.get(id)?.status === 'running';
    // Sleep in small steps so Pause/Stop react quickly.
    const wait = async (ms: number) => { const end = Date.now() + ms; while (Date.now() < end && live()) await sleep(Math.min(2000, end - Date.now())); };
    try {
      let sinceBatch = 0;
      for (;;) {
        const c = campaigns.get(id);
        if (!c || c.status !== 'running') break;
        const r = c.recipients.find(x => x.status === 'pending');
        if (!r) { c.status = 'done'; c.finishedAt = new Date().toISOString(); update(c); break; }

        // Sending hours + daily cap: wait (campaign stays "running") until allowed.
        const s = settings.get();
        const now = Date.now();
        const open = nextOpen(now, s);
        if (open > now) { await wait(Math.min(open - now, 60_000)); continue; }
        if (sentToday() >= s.dailyCap) { await wait(60_000); continue; }

        if (optouts.has(r.phone)) { r.status = 'skipped'; r.error = 'Opted out'; update(c); continue; }

        const vars = { name: r.name || '', phone: r.phone, ...(r.vars || {}) };
        const res = await sendOne(r.phone, personalize(c.payload, vars), { campaignId: id });
        const fresh = campaigns.get(id)!;
        const fr = fresh.recipients.find(x => x.phone === r.phone)!;
        if (fresh.status === 'cancelled') break;
        fr.status = res.ok ? 'sent' : 'failed';
        if (res.ok) fr.msgId = (res.result as any)?.key?.id; else fr.error = res.error;
        update(fresh);

        if (!fresh.recipients.some(x => x.status === 'pending')) continue;
        sinceBatch++;
        if (fresh.batchSize && sinceBatch >= fresh.batchSize) { sinceBatch = 0; await wait(fresh.batchPause * 1000); }
        else await wait(rand(fresh.minDelay, fresh.maxDelay) * 1000);
      }
    } finally { g.__running.delete(id); }
  },
};

function personalize(p: Payload, v: Record<string, string>): Payload {
  const t = (s?: string) => (s === undefined ? s : render(s, v));
  switch (p.type) {
    case 'text': return { ...p, text: t(p.text)! };
    case 'media': return { ...p, caption: t(p.caption) };
    case 'buttons': return { ...p, title: t(p.title)!, description: t(p.description)!, footer: t(p.footer) };
    case 'list': return { ...p, title: t(p.title)!, description: t(p.description)!, footer: t(p.footer) };
  }
}

export { contacts };
