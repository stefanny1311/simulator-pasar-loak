/**
 * SIMULATOR PASAR LOAK — PENYIMPANAN SALDO PENDING DIAMOND (api/_diamond-store.js)
 * -------------------------------------------------------------------------------
 * Modul internal (prefix `_` tidak dipublikasikan sebagai endpoint oleh Vercel).
 * Mendukung 2 jenis penyimpanan persisten tanpa state memori:
 *   1. Upstash Redis / Vercel KV (REST API) — via env:
 *      - UPSTASH_REDIS_REST_URL & UPSTASH_REDIS_REST_TOKEN
 *      - atau KV_REST_API_URL & KV_REST_API_TOKEN
 *   2. PostgreSQL / Supabase / Neon (via `pg` di package.json) — via env:
 *      - DATABASE_URL / POSTGRES_URL / POSTGRES_PRISMA_URL / SUPABASE_DB_URL
 */

let pgPool = null;
let pgSchemaPromise = null;

function getRedisConfig() {
  const url = (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || "").trim().replace(/\/+$/, "");
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || "").trim();
  if (url && token) return { url, token };
  return null;
}

function getPgConnString() {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.SUPABASE_DB_URL ||
    ""
  ).trim();
}

function getBackendMode() {
  if (getRedisConfig()) return "redis";
  if (getPgConnString()) return "postgres";
  return null;
}

async function redisExec(commandArgs) {
  const cfg = getRedisConfig();
  if (!cfg) throw new Error("Redis REST env belum dikonfigurasi.");
  const resp = await fetch(cfg.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(commandArgs),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || data.error) {
    throw new Error(data.error || `Redis HTTP ${resp.status}`);
  }
  return data.result;
}

function getPgPool() {
  if (pgPool) return pgPool;
  const connectionString = getPgConnString();
  if (!connectionString) return null;
  const { Pool } = require("pg");
  const isLocal = /localhost|127\.0\.0\.1/.test(connectionString);
  pgPool = new Pool({
    connectionString,
    max: 3,
    idleTimeoutMillis: 15000,
    connectionTimeoutMillis: 8000,
    ssl: isLocal ? false : { rejectUnauthorized: false },
  });
  return pgPool;
}

async function ensurePgSchema(db) {
  if (!pgSchemaPromise) {
    pgSchemaPromise = (async () => {
      await db.query(`
        CREATE TABLE IF NOT EXISTS diamond_pending (
          player_id TEXT PRIMARY KEY,
          pending_diamond INTEGER NOT NULL DEFAULT 0,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await db.query(`
        CREATE TABLE IF NOT EXISTS diamond_tx (
          tx_id TEXT PRIMARY KEY,
          player_id TEXT NOT NULL,
          amount_raw INTEGER NOT NULL DEFAULT 0,
          diamond INTEGER NOT NULL DEFAULT 0,
          donator_name TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
    })().catch((err) => {
      pgSchemaPromise = null;
      throw err;
    });
  }
  return pgSchemaPromise;
}

/**
 * Menambahkan saldo pending Diamond secara atomik & idempoten.
 * @param {string} playerId format PL-XXXXXX (uppercase)
 * @param {number} diamondJumlah jumlah Diamond yang ditambahkan
 * @param {object} meta { txId, amountRaw, donatorName }
 * @returns {Promise<{ added: boolean, duplicate?: boolean, pending?: number, backend: string }>}
 */
async function addPendingDiamond(playerId, diamondJumlah, meta = {}) {
  const pid = String(playerId || "").trim().toUpperCase();
  const amount = Math.floor(Number(diamondJumlah) || 0);
  const txId = meta.txId ? String(meta.txId).trim() : "";
  const amountRaw = Math.floor(Number(meta.amountRaw) || 0);
  const donatorName = meta.donatorName ? String(meta.donatorName).slice(0, 80) : null;

  const mode = getBackendMode();
  if (!mode) {
    const err = new Error(
      "Database pending Diamond belum dikonfigurasi. Isi UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN (atau DATABASE_URL PostgreSQL/Supabase) di Vercel Environment Variables."
    );
    err.code = "STORE_NOT_CONFIGURED";
    throw err;
  }

  if (mode === "redis") {
    if (txId) {
      // Cegah duplikasi webhook Saweria untuk transaksi yang sama (TTL 7 hari)
      const locked = await redisExec(["SET", `diamond:tx:${txId}`, "1", "NX", "EX", "604800"]);
      if (locked !== "OK") {
        return { added: false, duplicate: true, backend: "redis" };
      }
    }
    const newTotal = await redisExec(["INCRBY", `diamond:pending:${pid}`, String(amount)]);
    return { added: true, duplicate: false, pending: Number(newTotal) || amount, backend: "redis" };
  }

  // PostgreSQL / Supabase / Neon
  const db = getPgPool();
  await ensurePgSchema(db);
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    if (txId) {
      const txRes = await client.query(
        `INSERT INTO diamond_tx (tx_id, player_id, amount_raw, diamond, donator_name)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (tx_id) DO NOTHING
         RETURNING tx_id`,
        [txId, pid, amountRaw, amount, donatorName]
      );
      if (txRes.rowCount === 0) {
        await client.query("COMMIT");
        return { added: false, duplicate: true, backend: "postgres" };
      }
    }
    const upRes = await client.query(
      `INSERT INTO diamond_pending (player_id, pending_diamond, updated_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (player_id) DO UPDATE
       SET pending_diamond = diamond_pending.pending_diamond + EXCLUDED.pending_diamond,
           updated_at = NOW()
       RETURNING pending_diamond`,
      [pid, amount]
    );
    await client.query("COMMIT");
    return {
      added: true,
      duplicate: false,
      pending: Number(upRes.rows[0]?.pending_diamond) || amount,
      backend: "postgres",
    };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Mengambil seluruh saldo pending Diamond lalu mereset ke 0 secara atomik.
 * @param {string} playerId format PL-XXXXXX (uppercase)
 * @returns {Promise<{ diamond: number, backend: string }>}
 */
async function popPendingDiamond(playerId) {
  const pid = String(playerId || "").trim().toUpperCase();
  const mode = getBackendMode();
  if (!mode) {
    const err = new Error("Database pending Diamond belum dikonfigurasi.");
    err.code = "STORE_NOT_CONFIGURED";
    throw err;
  }

  if (mode === "redis") {
    const key = `diamond:pending:${pid}`;
    let raw;
    try {
      raw = await redisExec(["GETDEL", key]);
    } catch (_) {
      raw = await redisExec(["GET", key]);
      if (raw && Number(raw) > 0) {
        await redisExec(["DEL", key]);
      }
    }
    const diamond = Math.max(0, Math.floor(Number(raw) || 0));
    return { diamond, backend: "redis" };
  }

  const db = getPgPool();
  await ensurePgSchema(db);
  const res = await db.query(
    `WITH prev AS (
       SELECT player_id, pending_diamond
       FROM diamond_pending
       WHERE player_id = $1 AND pending_diamond > 0
       FOR UPDATE
     ),
     cleared AS (
       UPDATE diamond_pending dp
       SET pending_diamond = 0, updated_at = NOW()
       FROM prev
       WHERE dp.player_id = prev.player_id
     )
     SELECT pending_diamond FROM prev`,
    [pid]
  );
  const diamond = Math.max(0, Math.floor(Number(res.rows[0]?.pending_diamond) || 0));
  return { diamond, backend: "postgres" };
}

module.exports = {
  getBackendMode,
  addPendingDiamond,
  popPendingDiamond,
};
