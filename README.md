# CollabPad

A lightweight, collaborative plain-text editor. Share a link — anyone with it can read and edit the document. No login, no accounts, no fuss.

---

## Project Structure

```
collabpad/
├── server.js          # Express backend (REST API + static file server)
├── package.json
├── db/                # auto-created; one JSON file per document
│   └── <docId>.json
└── public/
    └── index.html     # entire frontend — single HTML/CSS/JS file
```

---

## API Design

| Method | Endpoint            | Description                               |
|--------|---------------------|-------------------------------------------|
| POST   | /api/documents      | Create empty doc → `{ id }`              |
| GET    | /api/documents/:id  | Fetch doc → `{ id, content, updated_at }` |
| PUT    | /api/documents/:id  | Overwrite content → `{ ok, updated_at }`  |
| GET    | *                   | Serve `index.html` (SPA catch-all)        |

All bodies are JSON.  No auth, no pagination.

---

## Document Model

Each document is stored as a plain JSON file in `db/<id>.json`:

```json
{
  "id":         "JxzOSD1VpG",
  "content":    "Hello, world!",
  "created_at": 1714000000,
  "updated_at": 1714003600
}
```

- **id** — 10-char nanoid (URL-safe, e.g. `JxzOSD1VpG`)
- **content** — raw UTF-8 plain text, up to ~2 MB
- **created_at / updated_at** — Unix timestamps (seconds)

No SQLite or external DB is needed. `fs.readFileSync` / `fs.writeFileSync` handle all I/O. Fine for personal-scale usage.

---

## How Auto-Save Works

```
User types  →  input event fires  →  debounce timer resets (1500 ms)
                                             ↓ (after 1.5 s of silence)
                               PUT /api/documents/:id  { content: "..." }
                                             ↓
                               Server overwrites db/<id>.json
                                             ↓
                               Status pill: Saving… → Saved ✓
```

A `beforeunload` handler also fires `navigator.sendBeacon` as a last-resort save when the tab closes.

---

## Concurrent Edit Strategy: Last-Write-Wins

There is no locking, diff merging, or WebSocket sync.  
Whichever client's `PUT` arrives last overwrites the file.

**Workflow for multiple collaborators:**

1. Person A edits and stops typing → auto-save fires.
2. Person B clicks **Refresh** to fetch Person A's version.
3. Person B edits → auto-save overwrites with B's version.

This is intentional for a personal/lightweight tool.

---

## Quickstart

```bash
cd collabpad
npm install        # only express + nanoid — no native bindings
npm start          # http://localhost:3000
```

For auto-reload during development:

```bash
npm run dev        # uses nodemon
```

---

## Deployment Options

### Option A — Railway (easiest, free tier)

1. Push to GitHub.
2. railway.app → New Project → Deploy from GitHub.
3. Railway auto-detects Node.js and runs `npm start`.

> **Persistence note:** Railway's free tier uses ephemeral storage.
> Add a **Railway Volume** mounted at `/data` and set:
> ```
> DB_DIR=/data
> ```
> The server reads `process.env.DB_DIR` for the document directory.

### Option B — Render (free tier)

- Build command: `npm install`
- Start command: `npm start`
- Add a **Render Disk** at `/data` and set `DB_DIR=/data`.

### Option C — VPS (e.g. DigitalOcean $4/mo)

```bash
git clone <your-repo> collabpad && cd collabpad
npm install
npm install -g pm2
pm2 start server.js --name collabpad
pm2 save && pm2 startup
```

Point nginx to `localhost:3000`.

### Option D — Localhost + ngrok (zero cost, instant)

```bash
npm start
ngrok http 3000   # gives you a public HTTPS URL to share
```

---

## Environment Variables

| Variable | Default            | Description                         |
|----------|--------------------|-------------------------------------|
| `PORT`   | `3000`             | HTTP listen port                    |
| `DB_DIR` | `./db`             | Directory where doc JSON files live |
