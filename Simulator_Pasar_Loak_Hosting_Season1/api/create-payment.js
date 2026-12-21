/**
 * SIMULATOR PASAR LOAK — VERCEL SERVERLESS FUNCTION (api/create-payment.js)
 * ---------------------------------------------------------------------------
 * Membuat Midtrans Snap Token secara aman di sisi server.
 *
 * Setup di Vercel Dashboard -> Settings -> Environment Variables:
 * - MIDTRANS_SERVER_KEY      : Server Key dari Dashboard Midtrans (Sandbox/Production)
 * - MIDTRANS_IS_PRODUCTION   : "true" untuk Production, kosong/"false" untuk Sandbox
 *
 * CATATAN KEAMANAN:
 * - JANGAN PERNAH menyimpan MIDTRANS_SERVER_KEY di file frontend HTML/JS.
 * - Harga & jumlah Diamond divalidasi ulang dari map server (tidak percaya nominal dari client).
 */

const PAKET_MAP = {
  pemula: {
    id: "pemula",
    name: "Paket Pemula (150 Diamond)",
    price: 5000,
    diamond: 150,
    bonus: 0,
    total: 150,
  },
  laris: {
    id: "laris",
    name: "Paket Paling Laris (300 + 45 Bonus Diamond)",
    price: 10000,
    diamond: 300,
    bonus: 45,
    total: 345,
  },
  juragan: {
    id: "juragan",
    name: "Paket Juragan Antik (600 + 100 Bonus Diamond)",
    price: 20000,
    diamond: 600,
    bonus: 100,
    total: 700,
  },
};

module.exports = async (req, res) => {
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method not allowed. Gunakan POST." });
  }

  const serverKey = (process.env.MIDTRANS_SERVER_KEY || "").trim();
  if (!serverKey) {
    return res.status(503).json({
      ok: false,
      code: "MIDTRANS_NOT_CONFIGURED",
      error: "MIDTRANS_SERVER_KEY belum dikonfigurasi di Environment Variables server.",
    });
  }

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch (_) {
      return res.status(400).json({ ok: false, error: "Body JSON tidak valid." });
    }
  }

  const paketId = String(body?.paketId || "").trim().toLowerCase();
  const userId = String(body?.userId || "tamu").trim().slice(0, 64) || "tamu";
  const paket = PAKET_MAP[paketId];

  if (!paket) {
    return res.status(400).json({ ok: false, error: "paketId tidak valid." });
  }

  const isProd = String(process.env.MIDTRANS_IS_PRODUCTION || "").toLowerCase() === "true";
  const snapUrl = isProd
    ? "https://app.midtrans.com/snap/v1/transactions"
    : "https://app.sandbox.midtrans.com/snap/v1/transactions";

  const orderId = `LOAK-${paket.id.toUpperCase()}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const authHeader = "Basic " + Buffer.from(`${serverKey}:`).toString("base64");

  const payload = {
    transaction_details: {
      order_id: orderId,
      gross_amount: paket.price,
    },
    item_details: [
      {
        id: `diamond_${paket.id}`,
        price: paket.price,
        quantity: 1,
        name: paket.name,
      },
    ],
    customer_details: {
      first_name: userId,
    },
    custom_field1: paket.id,
    custom_field2: String(paket.total),
    custom_field3: userId,
  };

  try {
    const resp = await fetch(snapUrl, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: authHeader,
      },
      body: JSON.stringify(payload),
    });

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data.token) {
      return res.status(resp.status >= 400 ? resp.status : 502).json({
        ok: false,
        error: data?.error_messages?.join(", ") || "Gagal membuat Snap Token Midtrans.",
        midtrans: data,
      });
    }

    return res.status(200).json({
      ok: true,
      orderId,
      token: data.token,
      redirect_url: data.redirect_url || "",
      isProduction: isProd,
      paket,
    });
  } catch (err) {
    return res.status(502).json({
      ok: false,
      error: "Tidak dapat terhubung ke server Midtrans: " + (err?.message || "unknown error"),
    });
  }
};
