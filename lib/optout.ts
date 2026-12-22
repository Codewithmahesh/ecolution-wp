import { readJson, writeJson } from './store';

const FILE = 'optouts.json';
type Map = Record<string, { at: string; reason: string }>;

const OPT_OUT = new Set(['stop', 'stop all', 'stopall', 'unsubscribe', 'opt out', 'optout', 'cancel', 'end', 'quit', 'remove me', 'sair', 'parar', 'cancelar', 'baja', 'detener']);
const OPT_IN = new Set(['start', 'unstop', 'subscribe']);
const norm = (t: unknown) => String(t ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
// Exact matches only, so "please don't stop" never unsubscribes anyone.
export const isOptOutText = (t: unknown) => OPT_OUT.has(norm(t));
export const isOptInText = (t: unknown) => OPT_IN.has(norm(t));

export const optouts = {
  all: () => readJson<Map>(FILE, {}),
  has: (phone: string) => !!optouts.all()[phone],
  add(phone: string, reason = 'manual') { const m = optouts.all(); if (!m[phone]) { m[phone] = { at: new Date().toISOString(), reason }; writeJson(FILE, m); } },
  remove(phone: string) { const m = optouts.all(); if (m[phone]) { delete m[phone]; writeJson(FILE, m); } },
};
