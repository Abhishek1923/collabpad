if (process.env.NODE_ENV !== "production") {
  require("dotenv").config();
}

const express    = require("express");
const mongoose   = require("mongoose");
const path       = require("path");
const { nanoid } = require("nanoid");

const app  = express();
const PORT = process.env.PORT || 3000;

if (!process.env.MONGO_URI) {
  console.error("FATAL: MONGO_URI environment variable is not set.");
  process.exit(1);
}

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("✅ MongoDB connected"))
  .catch(err => {
    console.error("❌ MongoDB connection failed:", err.message);
    process.exit(1);
  });

const docSchema = new mongoose.Schema(
  {
    _id:        { type: String },
    content:    { type: String, default: "" },
    created_at: { type: Number, default: () => Math.floor(Date.now() / 1000) },
    updated_at: { type: Number, default: () => Math.floor(Date.now() / 1000) },
  },
  { _id: false }
);

const Doc = mongoose.model("Document", docSchema);

app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "public")));

function validId(id) {
  return /^[A-Za-z0-9_-]{6,20}$/.test(id);
}

app.post("/api/documents", async (req, res) => {
  try {
    const id  = nanoid(10);
    const now = Math.floor(Date.now() / 1000);
    await Doc.create({ _id: id, content: "", created_at: now, updated_at: now });
    res.status(201).json({ id });
  } catch (err) {
    console.error("POST /api/documents error:", err.message);
    res.status(500).json({ error: "Could not create document" });
  }
});

app.get("/api/documents/:id", async (req, res) => {
  if (!validId(req.params.id))
    return res.status(400).json({ error: "Invalid document ID" });
  try {
    const doc = await Doc.findById(req.params.id).lean();
    if (!doc) return res.status(404).json({ error: "Document not found" });
    res.json({ id: doc._id, content: doc.content, updated_at: doc.updated_at });
  } catch (err) {
    console.error("GET /api/documents/:id error:", err.message);
    res.status(500).json({ error: "Database error" });
  }
});

app.put("/api/documents/:id", async (req, res) => {
  if (!validId(req.params.id))
    return res.status(400).json({ error: "Invalid document ID" });
  const { content } = req.body;
  if (content === undefined)
    return res.status(400).json({ error: "content field is required" });
  try {
    const now = Math.floor(Date.now() / 1000);
    const doc = await Doc.findByIdAndUpdate(
      req.params.id,
      { content, updated_at: now },
      // { new: true }
      { returnDocument: "after" }
    ).lean();
    if (!doc) return res.status(404).json({ error: "Document not found" });
    res.json({ ok: true, updated_at: doc.updated_at });
  } catch (err) {
    console.error("PUT /api/documents/:id error:", err.message);
    res.status(500).json({ error: "Database error" });
  }
});

app.get("*", (_req, res) =>
  res.sendFile(path.join(__dirname, "public", "index.html"))
);

app.listen(PORT, () =>
  console.log(`CollabPad  →  http://localhost:${PORT}`)
);