import { NextRequest } from 'next/server';
import { ok } from '@/lib/http';
import { logs, setLogStatus } from '@/lib/store';
import { campaigns } from '@/lib/campaign';
import { optouts, isOptOutText, isOptInText } from '@/lib/optout';

// Evolution posts events here. We record incoming messages (including button/list replies),
// delivery/read receipts, and handle STOP / START opt-outs.
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => null);
  if (!b) return ok();
  const ev = String(b.event || '').toLowerCase().replace(/_/g, '.');

  if (ev === 'messages.upsert') {
    const d = b.data;
    const m = d?.message || {};
    if (!d?.key?.fromMe) {
      const text =
        m.conversation || m.extendedTextMessage?.text ||
        m.buttonsResponseMessage?.selectedDisplayText || m.templateButtonReplyMessage?.selectedDisplayText ||
        m.listResponseMessage?.title || m.interactiveResponseMessage?.body?.text ||
        (m.imageMessage ? '[image]' : m.documentMessage ? '[document]' : m.audioMessage ? '[audio]' : '[message]');
      // WhatsApp may identify the sender by @lid; the real number is in remoteJidAlt/senderPn when present.
      const jid = String(d?.key?.remoteJid || '');
      const real = jid.endsWith('@lid') ? String(d?.key?.remoteJidAlt || d?.key?.senderPn || jid) : jid;
      const from = real.split('@')[0];
      const reply = m.buttonsResponseMessage || m.templateButtonReplyMessage || m.listResponseMessage || m.interactiveResponseMessage;
      logs.add({ direction: 'in', to: from, kind: reply ? 'button-reply' : 'message', preview: String(text).slice(0, 200), status: 'received' });

      if (/^\d{8,15}$/.test(from)) {
        if (isOptOutText(text)) optouts.add(from, reply ? 'button' : 'keyword');
        else if (!reply && isOptInText(text)) optouts.remove(from);
      }
      const stanza =
        m.buttonsResponseMessage?.contextInfo?.stanzaId || m.templateButtonReplyMessage?.contextInfo?.stanzaId ||
        m.listResponseMessage?.contextInfo?.stanzaId || m.interactiveResponseMessage?.contextInfo?.stanzaId;
      if (reply && stanza) campaigns.reply(stanza, String(text).slice(0, 100));
    }
  }

  if (ev === 'messages.update') {
    const items = Array.isArray(b.data) ? b.data : [b.data];
    for (const d of items) {
      const id = d?.keyId || d?.key?.id; const st = String(d?.status || '').toUpperCase();
      if (!id) continue;
      if (st === 'DELIVERY_ACK') { setLogStatus(id, 'delivered'); campaigns.receipt(id, 'delivered'); }
      else if (st === 'READ' || st === 'PLAYED') { setLogStatus(id, 'read'); campaigns.receipt(id, 'read'); }
    }
  }
  return ok();
}
