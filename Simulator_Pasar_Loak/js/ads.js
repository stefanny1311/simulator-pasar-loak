/**
 * SIMULATOR PASAR LOAK - PEMUAT IKLAN GOOGLE ADSENSE (ads.js)
 * ------------------------------------------------------------------
 * Memuat unit iklan Google AdSense (ca-pub-4626501946259699) secara aman.
 * - Mendukung Auto Ads dari <head> maupun unit banner di #adBar.
 * - Dibungkus try/catch agar game tetap berjalan mulus meskipun pemain
 *   sedang offline, di localhost, atau memakai AdBlocker.
 * - Jika kamu sudah membuat Ad Unit Slot ID (10 digit) di dashboard AdSense,
 *   cukup isi CONFIG.ADSENSE_SLOT_ID di js/data.js.
 */
window.Loak = window.Loak || {};

window.Loak.Ads = (() => {
  const CLIENT_ID = "ca-pub-4626501946259699";

  function init() {
    const bar = document.getElementById("adBar");
    const slotHost = document.getElementById("adSlotHost");
    const closeBtn = document.getElementById("btnCloseAdBar");
    const placeholder = document.getElementById("adPlaceholder");
    if (!bar || !slotHost) return;

    if (closeBtn) {
      closeBtn.addEventListener("click", () => {
        bar.classList.add("hidden");
        // Sesuaikan ulang ukuran kanvas 2.5D setelah bar iklan ditutup
        window.dispatchEvent(new Event("resize"));
      });
    }

    const cfg = window.Loak.DATA?.CONFIG || {};
    const slotId = String(cfg.ADSENSE_SLOT_ID || "").trim();

    // Buat elemen <ins class="adsbygoogle"> secara dinamis
    const ins = document.createElement("ins");
    ins.className = "adsbygoogle";
    ins.style.display = "block";
    ins.style.width = "100%";
    ins.style.height = "56px";
    ins.setAttribute("data-ad-client", cfg.ADSENSE_CLIENT || CLIENT_ID);
    if (slotId) {
      ins.setAttribute("data-ad-slot", slotId);
    }
    ins.setAttribute("data-ad-format", "horizontal");
    ins.setAttribute("data-full-width-responsive", "true");
    slotHost.appendChild(ins);

    // Sembunyikan teks placeholder begitu iframe iklan dari Google muncul
    const obs = new MutationObserver(() => {
      const status = ins.getAttribute("data-ad-status");
      if (status === "filled" || ins.querySelector("iframe")) {
        if (placeholder) placeholder.style.display = "none";
      }
    });
    obs.observe(ins, { attributes: true, childList: true, subtree: true });

    // Request pemuatan iklan setelah layout memiliki lebar > 0
    requestAnimationFrame(() => {
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch (_) {
        // Aman diabaikan pada file://, localhost, atau bila diblokir ekstensi
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  const DIRECT_AD_FALLBACK = "https://acidic-deal.com/DiSmf5";

  function openDirectAd() {
    const url = window.Loak.DATA?.CONFIG?.DIRECT_AD_URL || DIRECT_AD_FALLBACK;
    try {
      window.open(url, "_blank", "noopener,noreferrer");
      return true;
    } catch (_) {
      return false;
    }
  }

  return { CLIENT_ID, init, openDirectAd };
})();
