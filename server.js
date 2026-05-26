const express  = require("express");
const mongoose = require("mongoose");
const path     = require("path");
const { nanoid } = require("nanoid");

const app  = express();
const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI; // injected by Render

// ─── MongoDB connection ───────────────────────────────────────────────────────
mongoose.connect(MONGO_URI)
  .then(() => console.log("MongoDB connected"))
  .catch(err => { console.error("MongoDB connection error:", err); process.exit(1); });

// ─── Document schema ──────────────────────────────────────────────────────────
const docSchema = new mongoose.Schema({
  _id:        { type: String },          // nanoid IS the _id
  content:    { type: String, default: "" },
  created_at: { type: Number, default: () => Math.floor(Date.now() / 1000) },
  updated_at: { type: Number, default: () => Math.floor(Date.now() / 1000) },
}, { _id: false });                      // we supply _id ourselves

const Doc = mongoose.model("Document", docSchema);

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "public")));

// ─── ID validation helper ─────────────────────────────────────────────────────
function validId(id) {
  return /^[A-Za-z0-9_-]{6,20}$/.test(id);
}

// ─── API routes ───────────────────────────────────────────────────────────────

// POST /api/documents  →  create a new empty document
app.post("/api/documents", async (req, res) => {
  try {
    const id  = nanoid(10);
    const now = Math.floor(Date.now() / 1000);
    await Doc.create({ _id: id, content: "", created_at: now, updated_at: now });
    res.status(201).json({ id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Could not create document" });
  }
});

// GET /api/documents/:id  →  fetch document
app.get("/api/documents/:id", async (req, res) => {
  if (!validId(req.params.id))
    return res.status(400).json({ error: "Invalid ID" });
  try {
    const doc = await Doc.findById(req.params.id).lean();
    if (!doc) return res.status(404).json({ error: "Document not found" });
    res.json({ id: doc._id, content: doc.content, updated_at: doc.updated_at });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database error" });
  }
});

// PUT /api/documents/:id  →  overwrite content (last-write-wins)
app.put("/api/documents/:id", async (req, res) => {
  if (!validId(req.params.id))
    return res.status(400).json({ error: "Invalid ID" });
  const { content } = req.body;
  if (content === undefined)
    return res.status(400).json({ error: "content required" });
  try {
    const now = Math.floor(Date.now() / 1000);
    const doc = await Doc.findByIdAndUpdate(
      req.params.id,
      { content, updated_at: now },
      { new: true }
    ).lean();
    if (!doc) return res.status(404).json({ error: "Document not found" });
    res.json({ ok: true, updated_at: doc.updated_at });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database error" });
  }
});

// ─── SPA catch-all ────────────────────────────────────────────────────────────
app.get("*", (_req, res) =>
  res.sendFile(path.join(__dirname, "public", "index.html"))
);

// ─── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, () =>
  console.log(`CollabPad → http://localhost:${PORT}`)
);