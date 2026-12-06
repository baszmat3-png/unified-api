const express = require("express");
const cors = require("cors");
const { Pool } = require("pg");

const app = express();
app.use(express.json({ limit: "1mb" }));

// ---- الإعدادات (من متغيرات البيئة في Render) ----
const DATABASE_URL = process.env.DATABASE_URL;
const API_KEY = process.env.API_KEY; // مفتاح سري تضعه المواقع في الترويسة x-api-key
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean); // مثال: https://huc26-hsji.onrender.com,https://lawer-9bh1.onrender.com

if (!DATABASE_URL || !API_KEY) {
  console.error("DATABASE_URL و API_KEY مطلوبان");
  process.exit(1);
}

const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || ALLOWED_ORIGINS.includes(origin)) return cb(null, true);
      return cb(new Error("Origin not allowed"));
    },
  })
);

// ---- حماية بمفتاح ----
function auth(req, res, next) {
  if (req.get("x-api-key") !== API_KEY) {
    return res.status(401).json({ error: "unauthorized" });
  }
  next();
}

// اسم الموقع والمجموعة: حروف وأرقام وشرطات فقط
const NAME_RE = /^[a-z0-9_-]{1,64}$/i;
function validNames(req, res, next) {
  const { site, collection } = req.params;
  if (!NAME_RE.test(site) || !NAME_RE.test(collection)) {
    return res.status(400).json({ error: "invalid site or collection name" });
  }
  next();
}

// ---- إنشاء الجدول عند التشغيل ----
async function init() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS records (
      id BIGSERIAL PRIMARY KEY,
      site TEXT NOT NULL,
      collection TEXT NOT NULL,
      data JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS records_site_collection_idx
      ON records (site, collection, id DESC);
  `);
}

// ---- فحص الصحة (بدون مفتاح) ----
app.get("/health", (_req, res) => res.json({ ok: true }));

// ---- المسارات ----
// قائمة السجلات
app.get("/api/:site/:collection", auth, validNames, async (req, res) => {
  const limit = Math.min(parseInt(req.query.limit, 10) || 100, 500);
  const { rows } = await pool.query(
    `SELECT id, data, created_at, updated_at FROM records
     WHERE site = $1 AND collection = $2 ORDER BY id DESC LIMIT $3`,
    [req.params.site, req.params.collection, limit]
  );
  res.json(rows);
});

// إضافة سجل
app.post("/api/:site/:collection", auth, validNames, async (req, res) => {
  const { rows } = await pool.query(
    `INSERT INTO records (site, collection, data) VALUES ($1, $2, $3)
     RETURNING id, data, created_at, updated_at`,
    [req.params.site, req.params.collection, req.body]
  );
  res.status(201).json(rows[0]);
});

// قراءة سجل واحد
app.get("/api/:site/:collection/:id", auth, validNames, async (req, res) => {
  const { rows } = await pool.query(
    `SELECT id, data, created_at, updated_at FROM records
     WHERE site = $1 AND collection = $2 AND id = $3`,
    [req.params.site, req.params.collection, req.params.id]
  );
  if (!rows[0]) return res.status(404).json({ error: "not found" });
  res.json(rows[0]);
});

// تعديل سجل
app.put("/api/:site/:collection/:id", auth, validNames, async (req, res) => {
  const { rows } = await pool.query(
    `UPDATE records SET data = $4, updated_at = now()
     WHERE site = $1 AND collection = $2 AND id = $3
     RETURNING id, data, created_at, updated_at`,
    [req.params.site, req.params.collection, req.params.id, req.body]
  );
  if (!rows[0]) return res.status(404).json({ error: "not found" });
  res.json(rows[0]);
});

// حذف سجل
app.delete("/api/:site/:collection/:id", auth, validNames, async (req, res) => {
  const { rowCount } = await pool.query(
    `DELETE FROM records WHERE site = $1 AND collection = $2 AND id = $3`,
    [req.params.site, req.params.collection, req.params.id]
  );
  if (!rowCount) return res.status(404).json({ error: "not found" });
  res.json({ deleted: true });
});

// معالجة الأخطاء
app.use((err, _req, res, _next) => {
  console.error(err.message);
  res.status(500).json({ error: "server error" });
});

const PORT = process.env.PORT || 10000;
init()
  .then(() => app.listen(PORT, () => console.log(`API on ${PORT}`)))
  .catch((e) => {
    console.error("DB init failed:", e.message);
    process.exit(1);
  });
