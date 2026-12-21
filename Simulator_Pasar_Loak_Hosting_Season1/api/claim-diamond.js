/**
 * SIMULATOR PASAR LOAK — KLAIM PENDING DIAMOND (api/claim-diamond.js)
 * --------------------------------------------------------------------
 * Menerima HTTP GET /api/claim-diamond?playerId=PL-XXXXXX
 * - Jika ada saldo pendingDiamond > 0: kembalikan { success: true, diamond: jumlah }
 *   lalu reset saldo pending menjadi 0 secara atomik agar tidak bisa diklaim 2x.
 * - Jika tidak ada: kembalikan { success: true, diamond: 0 }.
 */

const { popPendingDiamond } = require("./_diamond-store");

const PLAYER_ID_VALID = /^PL-[A-Z0-9]{6}$/i;

module.exports = async (req, res) => {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, max-age=0");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method !== "GET") {
    return res.status(405).json({ success: false, diamond: 0, error: "Method not allowed. Gunakan GET." });
  }

  const rawId = String(req.query?.playerId || "").trim().toUpperCase();
  if (!PLAYER_ID_VALID.test(rawId)) {
    return res.status(400).json({
      success: false,
      diamond: 0,
      error: "Parameter playerId tidak valid (format: PL-XXXXXX).",
    });
  }

  try {
    const result = await popPendingDiamond(rawId);
    return res.status(200).json({
      success: true,
      playerId: rawId,
      diamond: result.diamond,
    });
  } catch (err) {
    if (err?.code === "STORE_NOT_CONFIGURED") {
      return res.status(200).json({
        success: true,
        playerId: rawId,
        diamond: 0,
        configured: false,
      });
    }
    return res.status(500).json({
      success: false,
      diamond: 0,
      error: err?.message || "Gagal memeriksa saldo pending Diamond.",
    });
  }
};
