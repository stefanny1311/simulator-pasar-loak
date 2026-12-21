/**
 * SIMULATOR PASAR LOAK — SAWERIA WEBHOOK (api/saweria-webhook.js)
 * ------------------------------------------------------------------
 * Menerima HTTP POST dari menu Integration -> Webhook di Saweria.
 *
 * Konversi nominal (amount_raw) ke Diamond (Kurs dasar: 3 Diamond = Rp100):
 *   - >= Rp20.000 -> +700 Diamond (600 + 100 Bonus — Paket Juragan Antik) + kelebihan Rp100 = 3 Diamond
 *   - >= Rp10.000 -> +345 Diamond (300 + 45 Bonus — Paket Paling Laris) + kelebihan Rp100 = 3 Diamond
 *   - Nominal bebas lainnya -> Math.floor(nominal / 100) * 3 (Rp5.000 -> +150 Diamond)
 *   - <  Rp100 -> diabaikan
 *
 * Ekstraksi ID Pemain dari field `message`: regex `PL-[A-Z0-9]{6}` (case-insensitive).
 *
 * Env Vars (pilih salah satu penyimpanan persisten):
 *   A. Upstash Redis / Vercel KV:
 *      - UPSTASH_REDIS_REST_URL & UPSTASH_REDIS_REST_TOKEN
 *      - (atau KV_REST_API_URL & KV_REST_API_TOKEN)
 *   B. PostgreSQL / Supabase / Neon:
 *      - DATABASE_URL (atau POSTGRES_URL / SUPABASE_DB_URL)
 *   Opsional:
 *      - SAWERIA_WEBHOOK_SECRET (jika ingin membatasi akses via query `?secret=...`)
 */

const { addPendingDiamond } = require("./_diamond-store");

const PLAYER_ID_REGEX = /PL-[A-Z0-9]{6}/i;

function convertRupiahToDiamond(amountRaw) {
  const n = Math.floor(Number(amountRaw) || 0);
  if (n < 100) return 0;
  if (n >= 20000) return 700 + Math.floor((n - 20000) / 100) * 3;
  if (n >= 10000) return 345 + Math.floor((n - 10000) / 100) * 3;
  return Math.floor(n / 100) * 3; // Rp5.000 -> 150 Diamond
}

module.exports = async (req, res) => {
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method not allowed. Gunakan POST." });
  }

  // Opsional: validasi query secret jika SAWERIA_WEBHOOK_SECRET diset di Vercel
  const expectedSecret = (process.env.SAWERIA_WEBHOOK_SECRET || "").trim();
  if (expectedSecret) {
    const provided = String(req.query?.secret || req.headers["x-webhook-secret"] || "").trim();
    if (provided !== expectedSecret) {
      return res.status(401).json({ ok: false, error: "Webhook secret tidak cocok." });
    }
  }

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch (_) {
      return res.status(400).json({ ok: false, error: "Payload JSON tidak valid." });
    }
  }
  body = body || {};

  const amountRaw = Number(body.amount_raw ?? body.amount ?? 0);
  const message = String(body.message || "");
  const donatorName = String(body.donator_name || "Anonim");
  const txId = String(body.id || "").trim();

  // Abaikan nominal di bawah Rp100 (tetap balas 200 OK agar Saweria tidak retry terus)
  const diamond = convertRupiahToDiamond(amountRaw);
  if (diamond <= 0) {
    return res.status(200).json({
      ok: true,
      ignored: true,
      reason: "Nominal di bawah Rp100.",
      amount_raw: amountRaw,
    });
  }

  // Ekstrak Player ID dari kolom pesan (contoh: PL-A7K9X2)
  const match = message.match(PLAYER_ID_REGEX);
  if (!match) {
    return res.status(200).json({
      ok: true,
      ignored: true,
      reason: "Player ID (format PL-XXXXXX) tidak ditemukan pada pesan Saweria.",
      message,
    });
  }

  const playerId = match[0].toUpperCase();

  try {
    const result = await addPendingDiamond(playerId, diamond, {
      txId,
      amountRaw,
      donatorName,
    });

    return res.status(200).json({
      ok: true,
      playerId,
      diamond: result.duplicate ? 0 : diamond,
      duplicate: !!result.duplicate,
      pending: result.pending ?? null,
      backend: result.backend,
    });
  } catch (err) {
    const status = err?.code === "STORE_NOT_CONFIGURED" ? 503 : 500;
    return res.status(status).json({
      ok: false,
      code: err?.code || "WEBHOOK_STORE_ERROR",
      error: err?.message || "Gagal menyimpan saldo pending Diamond.",
    });
  }
};
