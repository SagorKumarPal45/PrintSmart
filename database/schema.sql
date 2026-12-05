-- PrintSmart MySQL Schema for XAMPP (MariaDB / MySQL)
-- Privacy-First: Stores ONLY numeric optimization metrics and user preferences.
-- NEVER stores PDF file contents, images, or extracted text.

CREATE DATABASE IF NOT EXISTS `printsmart_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `printsmart_db`;

CREATE TABLE IF NOT EXISTS `app_settings` (
  `id` TINYINT UNSIGNED NOT NULL PRIMARY KEY DEFAULT 1,
  `bw_price_bdt` DECIMAL(8, 2) NOT NULL DEFAULT 2.00,
  `color_price_bdt` DECIMAL(8, 2) NOT NULL DEFAULT 5.00,
  `language` ENUM('en', 'bn') NOT NULL DEFAULT 'en',
  `sensitivity_preset` ENUM('strict', 'balanced', 'conservative') NOT NULL DEFAULT 'balanced',
  `ignore_margin_logos` TINYINT(1) NOT NULL DEFAULT 1,
  `db_consent_enabled` TINYINT(1) NOT NULL DEFAULT 0,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `app_settings`
  (`id`, `bw_price_bdt`, `color_price_bdt`, `language`, `sensitivity_preset`, `ignore_margin_logos`, `db_consent_enabled`)
VALUES
  (1, 2.00, 5.00, 'en', 'balanced', 1, 0);

CREATE TABLE IF NOT EXISTS `print_jobs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `document_label` VARCHAR(255) NOT NULL,
  `file_size_bytes` BIGINT UNSIGNED NOT NULL DEFAULT 0,
  `total_pages` INT UNSIGNED NOT NULL,
  `bw_pages` INT UNSIGNED NOT NULL,
  `color_pages` INT UNSIGNED NOT NULL,
  `needs_review_resolved` INT UNSIGNED NOT NULL DEFAULT 0,
  `manual_overrides` INT UNSIGNED NOT NULL DEFAULT 0,
  `bw_price_bdt` DECIMAL(8, 2) NOT NULL,
  `color_price_bdt` DECIMAL(8, 2) NOT NULL,
  `original_cost_bdt` DECIMAL(12, 2) NOT NULL,
  `optimized_cost_bdt` DECIMAL(12, 2) NOT NULL,
  `savings_bdt` DECIMAL(12, 2) NOT NULL,
  `savings_percent` DECIMAL(5, 2) NOT NULL,
  `sensitivity_preset` ENUM('strict', 'balanced', 'conservative') NOT NULL DEFAULT 'balanced',
  `processing_time_ms` INT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
