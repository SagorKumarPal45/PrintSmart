import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mysql from 'mysql2/promise';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT ?? 5788);
const SITE_DOMAIN = process.env.SITE_DOMAIN ?? 'https://pdf.innospherebd.com';

const ALLOWED_ORIGINS = new Set(
  [
    'https://pdf.innospherebd.com',
    'http://pdf.innospherebd.com',
    `http://localhost:${PORT}`,
    `http://127.0.0.1:${PORT}`,
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    ...(process.env.ALLOWED_ORIGINS
      ? process.env.ALLOWED_ORIGINS.split(',').map((s) => s.trim())
      : []),
  ].filter(Boolean)
);

const dbConfig = {
  host: process.env.MYSQL_HOST ?? '127.0.0.1',
  port: Number(process.env.MYSQL_PORT ?? 3306),
  user: process.env.MYSQL_USER ?? 'root',
  password: process.env.MYSQL_PASSWORD ?? '',
  database: process.env.MYSQL_DATABASE ?? 'printsmart_db',
  waitForConnections: true,
  connectionLimit: 5,
};

const pool = mysql.createPool(dbConfig);

const app = express();
app.set('trust proxy', 1);
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || ALLOWED_ORIGINS.has(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`CORS blocked for origin: ${origin}`));
      }
    },
  })
);
// Small JSON limit: only numeric stats/settings are ever accepted, never PDF files
app.use(express.json({ limit: '64kb' }));

app.get('/api/health', async (_req, res) => {
  try {
    const [rows] = await pool.query('SELECT DATABASE() AS db, VERSION() AS ver');
    const info = Array.isArray(rows) && rows.length > 0 ? rows[0] : {};
    res.json({
      ok: true,
      database: info.db ?? dbConfig.database,
      engine: info.ver ?? 'MySQL',
    });
  } catch (err) {
    res.status(503).json({
      ok: false,
      error: err instanceof Error ? err.message : 'MySQL unavailable',
    });
  }
});

app.get('/api/settings', async (_req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT bw_price_bdt, color_price_bdt, language, sensitivity_preset, ignore_margin_logos, db_consent_enabled FROM app_settings WHERE id = 1'
    );
    if (!Array.isArray(rows) || rows.length === 0) {
      res.status(404).json({ error: 'Settings not found' });
      return;
    }
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'DB error' });
  }
});

app.put('/api/settings', async (req, res) => {
  try {
    const allowedPresets = new Set(['strict', 'balanced', 'conservative']);
    const allowedLangs = new Set(['en', 'bn']);

    const updates = [];
    const values = [];

    if (typeof req.body.bw_price_bdt === 'number' && req.body.bw_price_bdt >= 0) {
      updates.push('bw_price_bdt = ?');
      values.push(req.body.bw_price_bdt);
    }
    if (typeof req.body.color_price_bdt === 'number' && req.body.color_price_bdt >= 0) {
      updates.push('color_price_bdt = ?');
      values.push(req.body.color_price_bdt);
    }
    if (allowedLangs.has(req.body.language)) {
      updates.push('language = ?');
      values.push(req.body.language);
    }
    if (allowedPresets.has(req.body.sensitivity_preset)) {
      updates.push('sensitivity_preset = ?');
      values.push(req.body.sensitivity_preset);
    }
    if (typeof req.body.ignore_margin_logos === 'boolean') {
      updates.push('ignore_margin_logos = ?');
      values.push(req.body.ignore_margin_logos ? 1 : 0);
    }
    if (typeof req.body.db_consent_enabled === 'boolean') {
      updates.push('db_consent_enabled = ?');
      values.push(req.body.db_consent_enabled ? 1 : 0);
    }

    if (updates.length > 0) {
      await pool.execute(
        `UPDATE app_settings SET ${updates.join(', ')} WHERE id = 1`,
        values
      );
    }
    const [rows] = await pool.query(
      'SELECT bw_price_bdt, color_price_bdt, language, sensitivity_preset, ignore_margin_logos, db_consent_enabled FROM app_settings WHERE id = 1'
    );
    res.json(Array.isArray(rows) ? rows[0] : {});
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'DB error' });
  }
});

app.get('/api/jobs', async (_req, res) => {
  try {
    const [jobs] = await pool.query(
      'SELECT * FROM print_jobs ORDER BY created_at DESC, id DESC LIMIT 100'
    );
    const [agg] = await pool.query(
      'SELECT COUNT(*) AS totalJobs, COALESCE(SUM(bw_pages), 0) AS totalPagesSavedFromColor, COALESCE(SUM(savings_bdt), 0) AS totalSavingsBdt FROM print_jobs'
    );
    const totalsRow = Array.isArray(agg) && agg.length > 0 ? agg[0] : {};
    res.json({
      jobs,
      totals: {
        totalJobs: Number(totalsRow.totalJobs ?? 0),
        totalPagesSavedFromColor: Number(totalsRow.totalPagesSavedFromColor ?? 0),
        totalSavingsBdt: Number(totalsRow.totalSavingsBdt ?? 0),
      },
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'DB error' });
  }
});

app.post('/api/jobs', async (req, res) => {
  try {
    const {
      document_label,
      file_size_bytes = 0,
      total_pages,
      bw_pages,
      color_pages,
      needs_review_resolved = 0,
      manual_overrides = 0,
      bw_price_bdt,
      color_price_bdt,
      original_cost_bdt,
      optimized_cost_bdt,
      savings_bdt,
      savings_percent,
      sensitivity_preset = 'balanced',
      processing_time_ms = 0,
    } = req.body ?? {};

    if (
      typeof document_label !== 'string' ||
      !Number.isInteger(total_pages) ||
      total_pages <= 0
    ) {
      res.status(400).json({ error: 'Invalid print job summary payload' });
      return;
    }

    const safePreset = ['strict', 'balanced', 'conservative'].includes(
      sensitivity_preset
    )
      ? sensitivity_preset
      : 'balanced';

    const [result] = await pool.execute(
      `INSERT INTO print_jobs (
        document_label, file_size_bytes, total_pages, bw_pages, color_pages,
        needs_review_resolved, manual_overrides, bw_price_bdt, color_price_bdt,
        original_cost_bdt, optimized_cost_bdt, savings_bdt, savings_percent,
        sensitivity_preset, processing_time_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        document_label.slice(0, 250),
        Math.max(0, Number(file_size_bytes) || 0),
        total_pages,
        Math.max(0, Number(bw_pages) || 0),
        Math.max(0, Number(color_pages) || 0),
        Math.max(0, Number(needs_review_resolved) || 0),
        Math.max(0, Number(manual_overrides) || 0),
        Math.max(0, Number(bw_price_bdt) || 0),
        Math.max(0, Number(color_price_bdt) || 0),
        Math.max(0, Number(original_cost_bdt) || 0),
        Math.max(0, Number(optimized_cost_bdt) || 0),
        Math.max(0, Number(savings_bdt) || 0),
        Math.max(0, Math.min(100, Number(savings_percent) || 0)),
        safePreset,
        Math.max(0, Number(processing_time_ms) || 0),
      ]
    );

    const insertId = result.insertId;
    const [rows] = await pool.query('SELECT * FROM print_jobs WHERE id = ?', [
      insertId,
    ]);
    res.status(201).json(Array.isArray(rows) ? rows[0] : { id: insertId });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'DB error' });
  }
});

app.delete('/api/jobs/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid job id' });
      return;
    }
    await pool.execute('DELETE FROM print_jobs WHERE id = ?', [id]);
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'DB error' });
  }
});

app.delete('/api/jobs', async (_req, res) => {
  try {
    await pool.execute('DELETE FROM print_jobs');
    res.json({ cleared: true });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'DB error' });
  }
});

// Serve built production frontend if dist/ exists
const distDir = path.resolve(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(
    express.static(distDir, {
      setHeaders(res, filePath) {
        if (
          filePath.endsWith('index.html') ||
          filePath.endsWith('sw.js') ||
          filePath.endsWith('manifest.webmanifest')
        ) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        }
      },
    })
  );
  app.get('*', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(
    `PrintSmart listening on http://localhost:${PORT} (Domain: ${SITE_DOMAIN}, MySQL: ${dbConfig.database})`
  );
});
