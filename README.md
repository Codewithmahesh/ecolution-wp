# WA Hub — WhatsApp messaging with Evolution API + Next.js

Full-stack Next.js 15 app (App Router, TypeScript, no DB) on top of [Evolution API v2](https://doc.evolution-api.com).

## Features
- **Connection**: create instance, QR / pairing code, live status, logout
- **Send**: text, **attachments** (image/video/audio/PDF/any doc + caption), **buttons** (reply / URL / call / copy), **list menus**
- **Bulk campaigns**: paste numbers, CSV upload, or saved contacts (filter by tag); `{{name}}` + any CSV column as variables; attachments and buttons in bulk; random delay + batch pauses; live progress, stop button, per-recipient status; dedupe + number validation; campaigns resume after a server restart
- **Contacts**: add, CSV import, tags, search
- **History**: outgoing log + incoming messages and button/list replies (via webhook)
- Optional HTTP Basic auth (`APP_PASSWORD`)

## Run
1. Have an Evolution API server running (e.g. `docker run` per their docs) and note its URL + `AUTHENTICATION_API_KEY`.
2. `cp .env.example .env.local` and fill in values (a `.env.local` is already created with placeholders).
3. `npm install && npm run dev` → http://localhost:3000
4. Connection tab → **Connect / show QR** → scan with WhatsApp.

Production: `npm run build && npm start`. Needs a long-running Node server (not serverless) because campaigns run in the background; data is stored in `data/`.

## Webhook (incoming replies)
Set `APP_PUBLIC_URL` to a URL Evolution can reach (e.g. an ngrok URL, or `http://host.docker.internal:3000` if Evolution is in Docker), then click Connect once. The app registers `/api/webhook` automatically.

## API
- `POST /api/send` JSON `{to,type:'text'|'buttons'|'list',...}` or multipart `to,caption,file`
- `POST /api/campaigns` multipart `meta` (JSON) + optional `file`; `GET /api/campaigns`, `GET|DELETE /api/campaigns/:id`
- `GET|POST|DELETE /api/contacts`, `GET /api/history`, `GET /api/instance/status`, `POST /api/instance/connect|logout`

## Notes
- Numbers: international format, digits only (`919876543210`). Set `DEFAULT_COUNTRY_CODE` to auto-prefix 10-digit local numbers.
- WhatsApp (unofficial Baileys) can render interactive buttons inconsistently and may ban numbers that spam. Use opted-in recipients and generous delays. For reliable buttons at scale, use Evolution's official Cloud API integration.
# ecolution-wp
