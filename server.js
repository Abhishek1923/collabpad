const express  = require("express");
const fs       = require("fs");
const path     = require("path");
const { nanoid } = require("nanoid");

const app  = express();
const PORT = process.env.PORT || 3000;
const DB_DIR = process.env.DB_DIR || path.join(__dirname, "db");

// ─── Ensure db directory exists ──────────────────────────────────────────────
fs.mkdirSync(DB_DIR, { recursive: true });

// ─── Tiny file-based document store ─────────────────────────────────────────
//  Each document is a single JSON file:  db/<id>.json
//  Schema: { id, content, created_at, updated_at }  (unix seconds)

function docPath(id) {
  // Sanitise: only allow nanoid-safe characters so no path traversal is possible
  if (!/^[A-Za-z0-9_-]{6,20}$/.test(id)) return null;
  return path.join(DB_DIR, `${id}.json`);
}

function readDoc(id) {
  const p = docPath(id);
  if (!p || !fs.existsSync(p)) return null;
  try { return JSON.parse(fs.readFileSync(p, "utf8")); }
  catch { return null; }
}

function writeDoc(id, content) {
  const p = docPath(id);
  if (!p) return false;
  const now = Math.floor(Date.now() / 1000);
  const existing = readDoc(id) || { id, created_at: now };
  const doc = { ...existing, content, updated_at: now };
  fs.writeFileSync(p, JSON.stringify(doc), "utf8");
  return doc;
}

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "public")));

// ─── API routes ───────────────────────────────────────────────────────────────

// POST /api/documents  →  create a new empty document
app.post("/api/documents", (req, res) => {
  const id  = nanoid(10);
  const now = Math.floor(Date.now() / 1000);
  const doc = { id, content: "", created_at: now, updated_at: now };
  fs.writeFileSync(docPath(id), JSON.stringify(doc), "utf8");
  res.status(201).json({ id });
});

// GET /api/documents/:id  →  fetch document
app.get("/api/documents/:id", (req, res) => {
  const doc = readDoc(req.params.id);
  if (!doc) return res.status(404).json({ error: "Document not found" });
  res.json(doc);
});

// PUT /api/documents/:id  →  overwrite content (last-write-wins)
app.put("/api/documents/:id", (req, res) => {
  if (!docPath(req.params.id)) return res.status(400).json({ error: "Invalid ID" });
  if (!readDoc(req.params.id)) return res.status(404).json({ error: "Document not found" });
  const { content } = req.body;
  if (content === undefined) return res.status(400).json({ error: "content required" });
  const doc = writeDoc(req.params.id, content);
  res.json({ ok: true, updated_at: doc.updated_at });
});

// ─── SPA catch-all ───────────────────────────────────────────────────────────
app.get("*", (_req, res) =>
  res.sendFile(path.join(__dirname, "public", "index.html"))
);

// ─── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, () =>
  console.log(`CollabPad  →  http://localhost:${PORT}`)
);
