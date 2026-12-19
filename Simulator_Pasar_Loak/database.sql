-- ============================================================================
-- DATABASE: Simulator Pasar Loak — Pasar Barang Antik Sidomulyo
-- Kompatibel dengan MySQL 5.7+ / MySQL 8.0+ / MariaDB 10.4+ (XAMPP)
-- Cara impor manual (opsional):
--   Buka http://localhost/phpmyadmin -> tab "Import" -> pilih file database.sql
--   (Catatan: api/config.php juga sudah otomatis membuat database & tabel ini
--    saat pertama kali diakses jika Apache & MySQL di XAMPP sudah aktif.)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `db_simulator_pasar_loak`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `db_simulator_pasar_loak`;

-- ----------------------------------------------------------------------------
-- 1. Tabel `users`: Menyimpan akun setiap pemain
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `username` VARCHAR(50) NOT NULL,
  `nama_lengkap` VARCHAR(100) DEFAULT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `last_slot` TINYINT UNSIGNED DEFAULT NULL COMMENT 'Slot terakhir yang dimainkan (1..3)',
  `tutorial_done` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `last_login_at` DATETIME DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_username` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. Tabel `game_saves`: Menyimpan maksimal 3 slot save per user
--    Kolom ringkasan (hari, uang, utang, reputasi, katalog_count) dipisah agar
--    mudah dipantau/diurutkan langsung di phpMyAdmin, sedangkan seluruh detail
--    stok, etalase, tren, dan lore disimpan utuh di `state_json`.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `game_saves` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL,
  `slot_number` TINYINT UNSIGNED NOT NULL COMMENT 'Nomor slot: 1, 2, atau 3',
  `hari` INT UNSIGNED NOT NULL DEFAULT 1,
  `waktu_menit` SMALLINT UNSIGNED NOT NULL DEFAULT 360 COMMENT '360 = 06:00 WIB, 1260 = 21:00 WIB',
  `uang` BIGINT NOT NULL DEFAULT 500000,
  `utang` BIGINT NOT NULL DEFAULT 10000000,
  `reputasi` INT NOT NULL DEFAULT 10,
  `katalog_count` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  `status_akhir` VARCHAR(20) DEFAULT NULL COMMENT 'NULL | menang | bangkrut',
  `state_json` LONGTEXT NOT NULL COMMENT 'State lengkap permainan dalam format JSON',
  `saved_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_user_slot` (`user_id`, `slot_number`),
  KEY `idx_saves_saved_at` (`saved_at`),
  CONSTRAINT `fk_game_saves_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT `chk_slot_range` CHECK (`slot_number` BETWEEN 1 AND 3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. View `v_user_saves`: Memudahkan pemantauan save tiap user di phpMyAdmin
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW `v_user_saves` AS
SELECT
  u.id AS user_id,
  u.username,
  u.nama_lengkap,
  gs.slot_number,
  gs.hari,
  CONCAT(
    LPAD(FLOOR(gs.waktu_menit / 60), 2, '0'), ':',
    LPAD(MOD(gs.waktu_menit, 60), 2, '0'), ' WIB'
  ) AS jam_pasar,
  gs.uang,
  gs.utang,
  gs.reputasi,
  gs.katalog_count,
  COALESCE(gs.status_akhir, 'berlangsung') AS status_permainan,
  gs.saved_at
FROM `users` u
LEFT JOIN `game_saves` gs ON gs.user_id = u.id
ORDER BY u.username ASC, gs.slot_number ASC;
