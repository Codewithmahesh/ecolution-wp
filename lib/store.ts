import fs from 'fs';
import path from 'path';

const DIR = path.join(process.cwd(), 'data');
export const UPLOAD_DIR = path.join(DIR, 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

export function readJson<T>(name: string, fallback: T): T {
  try { return JSON.parse(fs.readFileSync(path.join(DIR, name), 'utf8')); } catch { return fallback; }
}
export function writeJson(name: string, data: unknown) {
  const f = path.join(DIR, name);
  fs.writeFileSync(f + '.tmp', JSON.stringify(data, null, 2));
  fs.renameSync(f + '.tmp', f);
}

export interface Contact { id: string; name: string; phone: string; tags: string[]; vars?: Record<string, string> }
export interface LogEntry { id: string; at: string; direction: 'out' | 'in'; to: string; kind: string; preview: string; status: 'sent' | 'delivered' | 'read' | 'failed' | 'received'; msgId?: string; error?: string; campaignId?: string }

export const contacts = {
  all: () => readJson<Contact[]>('contacts.json', []),
  save: (c: Contact[]) => writeJson('contacts.json', c),
};

export const logs = {
  all: () => readJson<LogEntry[]>('logs.json', []),
  add(e: Omit<LogEntry, 'id' | 'at'>) {
    const all = logs.all();
    all.unshift({ id: crypto.randomUUID(), at: new Date().toISOString(), ...e });
    writeJson('logs.json', all.slice(0, 2000));
  },
};

export function setLogStatus(msgId: string, status: LogEntry['status']) {
  const rank = { failed: 0, sent: 1, delivered: 2, read: 3, received: 0 } as const;
  const all = logs.all();
  const e = all.find(x => x.msgId === msgId);
  if (e && rank[status] > rank[e.status]) { e.status = status; writeJson('logs.json', all); }
}

export const uid = () => crypto.randomUUID();
