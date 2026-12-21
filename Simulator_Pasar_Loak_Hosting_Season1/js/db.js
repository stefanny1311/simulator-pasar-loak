/**
 * SIMULATOR PASAR LOAK - PENYIMPANAN AKUN & SAVE GAME LOCALSTORAGE (db.js)
 * ------------------------------------------------------------------------
 * 100% berjalan di browser menggunakan localStorage — TANPA PHP, MySQL,
 * XAMPP, ataupun server/fetch() apa pun.
 *
 * Fitur:
 * - Sistem akun multi-user (Daftar, Login, Logout) tersimpan di localStorage.
 * - Setiap akun memiliki 3 slot save terpisah (`loak_u_<id>_slot_1..3`).
 * - Sesi login tetap bertahan saat refresh atau membuka ulang file index.html.
 * - Auto-save ter-debounce (250ms) + flush instan saat simpan manual,
 *   ganti hari, logout, atau menutup tab browser (`pagehide`).
 * - Tetap bisa dimainkan sebagai Tamu (slot lokal `loak_slot_1..3`) dan
 *   memindahkan save antar perangkat lewat Kode Save / file `.json`.
 */
window.Loak = window.Loak || {};

window.Loak.DB = (() => {
  const USERS_KEY = "loak_local_users_v2";
  const SESSION_KEY = "loak_local_session_v2";
  const MAX_SLOTS = 3;

  let currentUser = null; // { id, username, nama_lengkap, last_slot, tutorial_done } | null
  let cachedSlots = emptySlots();
  let syncState = "idle"; // idle | saving | saved | error
  const listeners = new Set();

  let saveTimer = null;
  let pendingPayload = null; // { slot, stateClone }

  function emptySlots() {
    return [1, 2, 3].map((slot) => ({ slot, empty: true, summary: null }));
  }

  function userSlotKey(userId, slot) {
    return `loak_u2_${userId}_slot_${slot}`;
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

  function storageAvailable() {
    try {
      const k = "__loak_ls_test__";
      localStorage.setItem(k, "1");
      localStorage.removeItem(k);
      return true;
    } catch (_) {
      return false;
    }
  }

  function randomHex(len = 16) {
    const chars = "0123456789abcdef";
    let out = "";
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      const arr = new Uint8Array(len);
      crypto.getRandomValues(arr);
      for (let i = 0; i < len; i++) out += chars[arr[i] & 15];
      return out;
    }
    for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * 16)];
    return out;
  }

  // Hash password murni JS agar berjalan aman di file:// maupun http/https
  function hashPassword(password, salt) {
    const input = `${salt}::loak_sidomulyo::${password}`;
    let h1 = 0xdeadbeef ^ salt.length;
    let h2 = 0x41c6ce57 ^ password.length;
    for (let round = 0; round < 128; round++) {
      const s = `${round}:${input}:${h1}:${h2}`;
      for (let i = 0; i < s.length; i++) {
        const ch = s.charCodeAt(i);
        h1 = Math.imul(h1 ^ ch, 2654435761);
        h2 = Math.imul(h2 ^ ch, 1597334677);
      }
      h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
      h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    }
    return `ls1$${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0).toString(16).padStart(8, "0")}`;
  }

  function readUsers() {
    try {
      const raw = localStorage.getItem(USERS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function writeUsers(users) {
    try {
      localStorage.setItem(USERS_KEY, JSON.stringify(users));
      return true;
    } catch (_) {
      return false;
    }
  }

  function sanitizeUser(u) {
    if (!u) return null;
    return {
      id: String(u.id),
      username: String(u.username),
      nama_lengkap: String(u.nama_lengkap || u.username),
      last_slot: u.last_slot >= 1 && u.last_slot <= MAX_SLOTS ? Number(u.last_slot) : null,
      tutorial_done: Boolean(u.tutorial_done),
    };
  }

  function buildSummary(state) {
    if (!state || typeof state !== "object") return null;
    return {
      hari: Number(state.hari) || 1,
      waktuMenit: state.waktuMenit ?? 360,
      uang: Number(state.uang) || 0,
      utang: Number(state.utang) || 0,
      reputasi: Number(state.reputasi) || 10,
      katalogCount: state.katalog && typeof state.katalog === "object" ? Object.keys(state.katalog).length : 0,
      statusAkhir: state.statusAkhir || null,
      savedAt: Number(state.savedAt) || 0,
    };
  }

  function readUserSlotState(userId, slot) {
    try {
      const raw = localStorage.getItem(userSlotKey(userId, slot));
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      const E = window.Loak.Engine;
      return E?.normalizeState ? E.normalizeState(parsed) : parsed;
    } catch (_) {
      return null;
    }
  }

  function readUserSlots(userId) {
    if (!userId) return emptySlots();
    const list = [];
    for (let i = 1; i <= MAX_SLOTS; i++) {
      const data = readUserSlotState(userId, i);
      list.push(
        data
          ? { slot: i, empty: false, summary: buildSummary(data) }
          : { slot: i, empty: true, summary: null }
      );
    }
    return list;
  }

  function resolveLastSlot(slots, preferred) {
    if (preferred >= 1 && preferred <= MAX_SLOTS) {
      if (slots.some((s) => s.slot === preferred && !s.empty)) return preferred;
    }
    const any = slots.find((s) => !s.empty);
    return any ? any.slot : null;
  }

  function updateUserRecord(userId, patchFn) {
    const users = readUsers();
    const idx = users.findIndex((u) => String(u.id) === String(userId));
    if (idx === -1) return null;
    patchFn(users[idx]);
    writeUsers(users);
    return users[idx];
  }

  function getSnapshot() {
    return {
      dbOnline: storageAvailable(),
      dbEngine: "localStorage",
      dbMessage: storageAvailable()
        ? "Penyimpanan lokal browser (localStorage) siap digunakan."
        : "Browser memblokir localStorage. Aktifkan penyimpanan browser agar progres bisa disimpan.",
      user: currentUser,
      slots: cachedSlots,
      syncState,
    };
  }

  // Muat sesi akun terakhir langsung dari localStorage (tanpa request jaringan)
  function hydrateSession() {
    try {
      const uid = localStorage.getItem(SESSION_KEY);
      if (!uid) {
        currentUser = null;
        cachedSlots = emptySlots();
        return;
      }
      const found = readUsers().find((u) => String(u.id) === String(uid));
      if (!found) {
        localStorage.removeItem(SESSION_KEY);
        currentUser = null;
        cachedSlots = emptySlots();
        return;
      }
      const slots = readUserSlots(found.id);
      const userObj = sanitizeUser(found);
      userObj.last_slot = resolveLastSlot(slots, userObj.last_slot);
      currentUser = userObj;
      cachedSlots = slots;
    } catch (_) {
      currentUser = null;
      cachedSlots = emptySlots();
    }
  }

  function checkStatus() {
    hydrateSession();
    notify();
    return Promise.resolve(getSnapshot());
  }

  function register({ username, nama_lengkap = "", password }) {
    flushPendingSave();
    if (!storageAvailable()) {
      return Promise.resolve({
        ok: false,
        pesan: "Browser memblokir localStorage. Tidak dapat membuat akun.",
      });
    }
    const cleanUser = String(username || "").trim();
    const cleanNama = String(nama_lengkap || "").trim().slice(0, 80);
    const cleanPass = String(password || "");

    if (!/^[a-zA-Z0-9_]{3,30}$/.test(cleanUser)) {
      return Promise.resolve({
        ok: false,
        pesan: "Username harus 3–30 karakter (huruf, angka, atau garis bawah _).",
      });
    }
    if (cleanPass.length < 4) {
      return Promise.resolve({
        ok: false,
        pesan: "Password minimal 4 karakter.",
      });
    }

    const users = readUsers();
    if (users.some((u) => String(u.username).toLowerCase() === cleanUser.toLowerCase())) {
      return Promise.resolve({
        ok: false,
        pesan: "Username tersebut sudah dipakai. Silakan pilih username lain.",
      });
    }

    const salt = randomHex(16);
    const now = Date.now();
    const newRecord = {
      id: `u_${now.toString(36)}_${randomHex(6)}`,
      username: cleanUser,
      nama_lengkap: cleanNama || cleanUser,
      salt,
      password_hash: hashPassword(cleanPass, salt),
      last_slot: null,
      tutorial_done: false,
      created_at: now,
      last_login_at: now,
    };

    users.push(newRecord);
    if (!writeUsers(users)) {
      return Promise.resolve({
        ok: false,
        pesan: "Gagal menyimpan akun (memori localStorage penuh).",
      });
    }

    try { localStorage.setItem(SESSION_KEY, newRecord.id); } catch (_) {}
    currentUser = sanitizeUser(newRecord);
    cachedSlots = emptySlots();
    setSyncState("saved");
    notify();

    return Promise.resolve({
      ok: true,
      pesan: `Akun @${newRecord.username} berhasil dibuat!`,
      user: currentUser,
      slots: cachedSlots,
    });
  }

  function login({ username, password }) {
    flushPendingSave();
    if (!storageAvailable()) {
      return Promise.resolve({
        ok: false,
        pesan: "Browser memblokir localStorage. Tidak dapat masuk akun.",
      });
    }
    const cleanUser = String(username || "").trim();
    const cleanPass = String(password || "");

    if (!cleanUser || !cleanPass) {
      return Promise.resolve({
        ok: false,
        pesan: "Masukkan username dan password.",
      });
    }

    const users = readUsers();
    const idx = users.findIndex((u) => String(u.username).toLowerCase() === cleanUser.toLowerCase());
    if (idx === -1) {
      return Promise.resolve({ ok: false, pesan: "Username atau password salah." });
    }
    const rec = users[idx];
    const checkHash = hashPassword(cleanPass, rec.salt || "");
    if (checkHash !== rec.password_hash) {
      return Promise.resolve({ ok: false, pesan: "Username atau password salah." });
    }

    rec.last_login_at = Date.now();
    writeUsers(users);
    try { localStorage.setItem(SESSION_KEY, rec.id); } catch (_) {}

    const slots = readUserSlots(rec.id);
    const userObj = sanitizeUser(rec);
    userObj.last_slot = resolveLastSlot(slots, userObj.last_slot);
    currentUser = userObj;
    cachedSlots = slots;
    setSyncState("idle");
    notify();

    return Promise.resolve({
      ok: true,
      pesan: `Selamat datang kembali, @${userObj.username}!`,
      user: currentUser,
      slots: cachedSlots,
    });
  }

  function flushPendingSave() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    if (!pendingPayload) {
      return Promise.resolve({ ok: true });
    }
    const { userId, slot, stateClone } = pendingPayload;
    pendingPayload = null;
    if (!userId) return Promise.resolve({ ok: false });
    try {
      stateClone.savedAt = Date.now();
      localStorage.setItem(userSlotKey(userId, slot), JSON.stringify(stateClone));
      updateUserRecord(userId, (u) => {
        u.last_slot = slot;
      });
      if (currentUser && currentUser.id === userId) {
        currentUser.last_slot = slot;
        cachedSlots = readUserSlots(userId);
      }
      setSyncState("saved");
      notify();
      return Promise.resolve({ ok: true, slot, slots: cachedSlots });
    } catch (_) {
      setSyncState("error");
      notify();
      return Promise.resolve({ ok: false, pesan: "Gagal menyimpan (memori localStorage penuh)." });
    }
  }

  function logout() {
    flushPendingSave();
    try { localStorage.removeItem(SESSION_KEY); } catch (_) {}
    currentUser = null;
    cachedSlots = emptySlots();
    pendingPayload = null;
    setSyncState("idle");
    notify();
    return Promise.resolve({ ok: true, pesan: "Berhasil keluar dari akun." });
  }

  function isAuthenticated() {
    return Boolean(currentUser && currentUser.id);
  }

  function getUser() {
    return currentUser;
  }

  function getSlots() {
    return cachedSlots;
  }

  function getLastSlot() {
    if (!currentUser) return null;
    return resolveLastSlot(cachedSlots, currentUser.last_slot);
  }

  function queueSaveSlot(slot, state, { immediate = false } = {}) {
    if (!isAuthenticated()) return Promise.resolve({ ok: false });
    const target = Math.max(1, Math.min(MAX_SLOTS, Math.round(Number(slot) || 1)));
    const now = Date.now();
    state.savedAt = now;
    const summary = buildSummary(state);
    cachedSlots = cachedSlots.map((s) =>
      s.slot === target ? { slot: target, empty: false, summary } : s
    );
    currentUser.last_slot = target;

    let stateClone;
    try {
      stateClone = JSON.parse(JSON.stringify(state));
    } catch (_) {
      stateClone = state;
    }
    pendingPayload = { userId: currentUser.id, slot: target, stateClone };
    setSyncState("saving");

    if (immediate) {
      return flushPendingSave();
    }
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      flushPendingSave();
    }, 250);
    return Promise.resolve({ ok: true, queued: true });
  }

  function loadSlot(slot) {
    flushPendingSave();
    if (!isAuthenticated()) {
      return Promise.resolve({ ok: false, pesan: "Silakan login terlebih dahulu." });
    }
    const target = Math.max(1, Math.min(MAX_SLOTS, Math.round(Number(slot) || 1)));
    const data = readUserSlotState(currentUser.id, target);
    if (!data) {
      return Promise.resolve({ ok: false, pesan: `Slot ${target} masih kosong.` });
    }
    const E = window.Loak.Engine;
    if (E?.setActiveSlot) E.setActiveSlot(target);
    currentUser.last_slot = target;
    updateUserRecord(currentUser.id, (u) => {
      u.last_slot = target;
    });
    notify();
    return Promise.resolve({ ok: true, state: data, pesan: `Slot ${target} berhasil dimuat.` });
  }

  function deleteSlot(slot) {
    const target = Math.max(1, Math.min(MAX_SLOTS, Math.round(Number(slot) || 1)));
    if (pendingPayload && pendingPayload.slot === target) {
      pendingPayload = null;
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
      }
    }
    if (!isAuthenticated()) {
      return Promise.resolve({ ok: false, pesan: "Belum login." });
    }
    try { localStorage.removeItem(userSlotKey(currentUser.id, target)); } catch (_) {}
    cachedSlots = readUserSlots(currentUser.id);
    const nextLast = resolveLastSlot(cachedSlots, currentUser.last_slot === target ? null : currentUser.last_slot);
    currentUser.last_slot = nextLast;
    updateUserRecord(currentUser.id, (u) => {
      u.last_slot = nextLast;
    });
    notify();
    return Promise.resolve({ ok: true, slots: cachedSlots, lastSlot: nextLast });
  }

  function markTutorialDone() {
    if (!isAuthenticated()) return Promise.resolve({ ok: false });
    currentUser.tutorial_done = true;
    updateUserRecord(currentUser.id, (u) => {
      u.tutorial_done = true;
    });
    return Promise.resolve({ ok: true });
  }

  function onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  // Simpan antrean save secara instan saat menutup / me-refresh halaman
  window.addEventListener("pagehide", () => {
    if (pendingPayload && isAuthenticated()) {
      flushPendingSave();
    }
  });

  // Inisialisasi sesi seketika saat script dimuat
  hydrateSession();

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
