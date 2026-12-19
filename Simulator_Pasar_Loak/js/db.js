/**
 * SIMULATOR PASAR LOAK - KLIEN DATABASE & AUTENTIKASI USER (db.js)
 * ------------------------------------------------------------------
 * Menghubungkan game dengan REST API PHP + MySQL (api/index.php).
 * - Mendukung Register, Login, Logout multi-user.
 * - Menyimpan & memuat 3 slot save milik masing-masing user di MySQL.
 * - Auto-save ter-debounce (450ms) agar gameplay 60fps tetap mulus,
 *   serta flush instan saat simpan manual, ganti hari, logout, atau tutup tab.
 * - Otomatis fallback ke Mode Tamu (localStorage) jika dibuka lewat file://
 *   atau saat MySQL XAMPP belum dinyalakan.
 */
window.Loak = window.Loak || {};

window.Loak.DB = (() => {
  const API_URL = "api/index.php";

  let dbOnline = null; // null | true | false
  let dbMessage = "";
  let currentUser = null; // { id, username, nama_lengkap, last_slot, tutorial_done } | null
  let cachedSlots = emptySlots();
  let syncState = "idle"; // idle | saving | saved | error
  const listeners = new Set();

  // Antrean auto-save per slot
  let saveTimer = null;
  let pendingPayload = null; // { slot, stateClone }

  function emptySlots() {
    return [1, 2, 3].map((slot) => ({ slot, empty: true, summary: null }));
  }

  function notify() {
    listeners.forEach((fn) => {
      try { fn(getSnapshot()); } catch (_) {}
    });
  }

  function setSyncState(next) {
    if (syncState !== next) {
      syncState = next;
      notify();
    }
  }

  function getSnapshot() {
    return {
      dbOnline,
      dbMessage,
      user: currentUser,
      slots: cachedSlots,
      syncState,
    };
  }

  async function apiFetch(action, { method = "GET", query = "", body = null, keepalive = false } = {}) {
    if (window.location.protocol === "file:") {
      return {
        ok: false,
        dbOnline: false,
        pesan: "Game dibuka lewat file://. Buka lewat http://localhost/Simulator_Pasar_Loak/ (XAMPP) agar terhubung ke database MySQL.",
      };
    }

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);
    try {
      const url = `${API_URL}?action=${encodeURIComponent(action)}${query ? `&${query}` : ""}`;
      const opts = {
        method,
        credentials: "same-origin",
        headers: { Accept: "application/json" },
        signal: ctrl.signal,
        keepalive,
      };
      if (body !== null) {
        opts.headers["Content-Type"] = "application/json";
        opts.body = JSON.stringify(body);
      }
      const res = await fetch(url, opts);
      const text = await res.text();
      let data = null;
      try {
        data = JSON.parse(text);
      } catch (_) {
        return {
          ok: false,
          dbOnline: false,
          pesan: "Server tidak menjalankan PHP. Pastikan dibuka lewat Apache XAMPP (http://localhost/...).",
        };
      }
      return data;
    } catch (err) {
      return {
        ok: false,
        dbOnline: false,
        pesan: "Tidak dapat menghubungi server Apache/MySQL XAMPP.",
      };
    } finally {
      clearTimeout(timer);
    }
  }

  async function checkStatus() {
    const res = await apiFetch("status");
    if (res && res.dbOnline) {
      dbOnline = true;
      dbMessage = "Terhubung ke MySQL";
      currentUser = res.user || null;
      cachedSlots = Array.isArray(res.slots) && res.slots.length === 3 ? res.slots : emptySlots();
    } else {
      dbOnline = false;
      dbMessage = res?.pesan || "Database MySQL belum aktif.";
      currentUser = null;
      cachedSlots = emptySlots();
    }
    notify();
    return getSnapshot();
  }

  async function register({ username, nama_lengkap = "", password }) {
    const res = await apiFetch("register", {
      method: "POST",
      body: { username, nama_lengkap, password },
    });
    if (res?.ok && res.user) {
      dbOnline = true;
      currentUser = res.user;
      cachedSlots = Array.isArray(res.slots) && res.slots.length === 3 ? res.slots : emptySlots();
      setSyncState("idle");
      notify();
    }
    return res;
  }

  async function login({ username, password }) {
    const res = await apiFetch("login", {
      method: "POST",
      body: { username, password },
    });
    if (res?.ok && res.user) {
      dbOnline = true;
      currentUser = res.user;
      cachedSlots = Array.isArray(res.slots) && res.slots.length === 3 ? res.slots : emptySlots();
      setSyncState("idle");
      notify();
    }
    return res;
  }

  async function flushPendingSave(keepalive = false) {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    if (!pendingPayload || !isAuthenticated()) return { ok: true };
    const { slot, stateClone } = pendingPayload;
    pendingPayload = null;
    setSyncState("saving");
    const res = await apiFetch("save_slot", {
      method: "POST",
      body: { slot, state: stateClone },
      keepalive,
    });
    if (res?.ok) {
      if (Array.isArray(res.slots) && res.slots.length === 3) cachedSlots = res.slots;
      if (currentUser) currentUser.last_slot = slot;
      setSyncState("saved");
    } else {
      setSyncState("error");
    }
    notify();
    return res;
  }

  async function logout() {
    await flushPendingSave();
    const res = await apiFetch("logout", { method: "POST" });
    currentUser = null;
    cachedSlots = emptySlots();
    pendingPayload = null;
    setSyncState("idle");
    notify();
    return res;
  }

  function isAuthenticated() {
    return Boolean(dbOnline && currentUser && currentUser.id);
  }

  function getUser() {
    return currentUser;
  }

  function getSlots() {
    return cachedSlots;
  }

  function getLastSlot() {
    if (!currentUser) return null;
    const pref = currentUser.last_slot;
    if (pref >= 1 && pref <= 3) {
      const found = cachedSlots.find((s) => s.slot === pref && !s.empty);
      if (found) return pref;
    }
    const any = cachedSlots.find((s) => !s.empty);
    return any ? any.slot : null;
  }

  function updateLocalSlotCache(slot, state) {
    const now = Date.now();
    state.savedAt = now;
    const summary = {
      hari: state.hari || 1,
      waktuMenit: state.waktuMenit ?? 360,
      uang: state.uang ?? 0,
      utang: state.utang ?? 0,
      reputasi: state.reputasi ?? 10,
      katalogCount: Object.keys(state.katalog || {}).length,
      statusAkhir: state.statusAkhir || null,
      savedAt: now,
    };
    cachedSlots = cachedSlots.map((s) =>
      s.slot === slot ? { slot, empty: false, summary } : s
    );
    if (currentUser) currentUser.last_slot = slot;
  }

  function queueSaveSlot(slot, state, { immediate = false } = {}) {
    if (!isAuthenticated()) return Promise.resolve({ ok: false });
    updateLocalSlotCache(slot, state);
    let stateClone;
    try {
      stateClone = JSON.parse(JSON.stringify(state));
    } catch (_) {
      stateClone = state;
    }
    pendingPayload = { slot, stateClone };
    setSyncState("saving");

    if (immediate) {
      return flushPendingSave();
    }
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      flushPendingSave();
    }, 450);
    return Promise.resolve({ ok: true, queued: true });
  }

  async function loadSlot(slot) {
    await flushPendingSave();
    const res = await apiFetch("load_slot", { query: `slot=${encodeURIComponent(slot)}` });
    if (res?.ok && res.state) {
      const E = window.Loak.Engine;
      const norm = E?.normalizeState ? E.normalizeState(res.state) : res.state;
      if (norm) {
        if (E?.setActiveSlot) E.setActiveSlot(slot);
        if (currentUser) currentUser.last_slot = slot;
        notify();
        return { ok: true, state: norm, pesan: res.pesan };
      }
    }
    return { ok: false, pesan: res?.pesan || "Gagal memuat slot dari database." };
  }

  async function deleteSlot(slot) {
    if (pendingPayload && pendingPayload.slot === slot) {
      pendingPayload = null;
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
      }
    }
    const res = await apiFetch("delete_slot", {
      method: "POST",
      body: { slot },
    });
    if (res?.ok) {
      cachedSlots = Array.isArray(res.slots) && res.slots.length === 3 ? res.slots : emptySlots();
      if (currentUser) currentUser.last_slot = res.lastSlot ?? null;
      notify();
    }
    return res;
  }

  async function markTutorialDone() {
    if (currentUser) currentUser.tutorial_done = true;
    if (!isAuthenticated()) return;
    await apiFetch("set_tutorial", { method: "POST", body: { done: 1 } });
  }

  function onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  // Pastikan antrean save terkirim jika pemain menutup/me-refresh tab browser
  window.addEventListener("pagehide", () => {
    if (pendingPayload && isAuthenticated()) {
      flushPendingSave(true);
    }
  });

  return {
    checkStatus,
    register,
    login,
    logout,
    isAuthenticated,
    getUser,
    getSlots,
    getLastSlot,
    getSnapshot,
    queueSaveSlot,
    flushPendingSave,
    loadSlot,
    deleteSlot,
    markTutorialDone,
    onChange,
  };
})();
