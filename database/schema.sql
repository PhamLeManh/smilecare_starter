-- =============================================================================
-- SmileCare Dental Management System - MySQL Database Schema v2
-- Charset: utf8mb4, Collation: utf8mb4_unicode_ci, Engine: InnoDB
-- Updated to align with service layer implementation
-- =============================================================================

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS `audit_logs`;
DROP TABLE IF EXISTS `system_settings`;
DROP TABLE IF EXISTS `payments`;
DROP TABLE IF EXISTS `invoice_items`;
DROP TABLE IF EXISTS `invoices`;
DROP TABLE IF EXISTS `prescriptions`;
DROP TABLE IF EXISTS `treatments`;
DROP TABLE IF EXISTS `odontograms`;
DROP TABLE IF EXISTS `encounters`;
DROP TABLE IF EXISTS `queue_entries`;
DROP TABLE IF EXISTS `appointment_status_logs`;
DROP TABLE IF EXISTS `appointments`;
DROP TABLE IF EXISTS `services`;
DROP TABLE IF EXISTS `dentist_time_offs`;
DROP TABLE IF EXISTS `dentist_schedules`;
DROP TABLE IF EXISTS `dentists`;
DROP TABLE IF EXISTS `staff`;
DROP TABLE IF EXISTS `medical_alerts`;
DROP TABLE IF EXISTS `patients`;
DROP TABLE IF EXISTS `user_tokens`;
DROP TABLE IF EXISTS `role_permissions`;
DROP TABLE IF EXISTS `permissions`;
DROP TABLE IF EXISTS `users`;
DROP TABLE IF EXISTS `roles`;
SET FOREIGN_KEY_CHECKS = 1;

-- -----------------------------------------------------------------------------
-- 1. AUTHENTICATION & ACCESS CONTROL (RBAC)
-- -----------------------------------------------------------------------------

CREATE TABLE `roles` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `code` VARCHAR(50) NOT NULL UNIQUE COMMENT 'PATIENT, RECEPTIONIST, DENTIST, ADMIN',
    `name` VARCHAR(100) NOT NULL,
    `description` VARCHAR(255) NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `permissions` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `code` VARCHAR(100) NOT NULL UNIQUE,
    `name` VARCHAR(150) NOT NULL,
    `module` VARCHAR(50) NOT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `role_permissions` (
    `role_id` INT NOT NULL,
    `permission_id` INT NOT NULL,
    PRIMARY KEY (`role_id`, `permission_id`),
    CONSTRAINT `fk_rp_role` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_rp_permission` FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `users` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `role_id` INT NOT NULL,
    `email` VARCHAR(150) NULL UNIQUE,
    `phone` VARCHAR(20) NULL UNIQUE,
    `password_hash` VARCHAR(255) NOT NULL,
    `full_name` VARCHAR(150) NOT NULL,
    `avatar_url` VARCHAR(255) NULL,
    `status` ENUM('PENDING_ACTIVATION', 'ACTIVE', 'SUSPENDED') NOT NULL DEFAULT 'PENDING_ACTIVATION',
    `email_verified_at` TIMESTAMP NULL,
    `phone_verified_at` TIMESTAMP NULL,
    `last_login_at` TIMESTAMP NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT `fk_users_role` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`),
    INDEX `idx_users_role` (`role_id`),
    INDEX `idx_users_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `user_tokens` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `user_id` BIGINT NOT NULL,
    `token` VARCHAR(255) NOT NULL UNIQUE,
    `type` ENUM('ACTIVATION', 'PASSWORD_RESET', 'REFRESH_TOKEN', 'OTP') NOT NULL,
    `expires_at` TIMESTAMP NOT NULL,
    `used_at` TIMESTAMP NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_tokens_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
    INDEX `idx_tokens_lookup` (`token`, `type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 2. PATIENT RECORDS (HỒ SƠ BỆNH NHÂN)
-- -----------------------------------------------------------------------------

CREATE TABLE `patients` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `user_id` BIGINT NULL UNIQUE COMMENT 'Liên kết tài khoản người dùng nếu tự đăng ký',
    `patient_code` VARCHAR(30) NOT NULL UNIQUE COMMENT 'VD: BN-2026-0001 hoặc WI-2026-0001 cho walk-in',
    `full_name` VARCHAR(150) NOT NULL,
    `gender` ENUM('MALE', 'FEMALE', 'OTHER') NOT NULL DEFAULT 'OTHER',
    `dob` DATE NULL,
    `phone` VARCHAR(20) NOT NULL,
    `email` VARCHAR(150) NULL,
    `address` VARCHAR(255) NULL,
    `blood_type` VARCHAR(10) NULL COMMENT 'A, B, AB, O (kèm Rh+/-)',
    `allergies` TEXT NULL COMMENT 'Danh sách dị ứng thuốc/vật liệu',
    `chronic_conditions` TEXT NULL COMMENT 'Bệnh nền mãn tính',
    `emergency_contact_name` VARCHAR(150) NULL,
    `emergency_contact_phone` VARCHAR(20) NULL,
    `notes` TEXT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT `fk_patients_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
    INDEX `idx_patients_phone` (`phone`),
    INDEX `idx_patients_code` (`patient_code`),
    INDEX `idx_patients_name` (`full_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `medical_alerts` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `patient_id` BIGINT NOT NULL,
    `alert_type` VARCHAR(100) NOT NULL COMMENT 'Dị ứng thuốc, Bệnh tim mạch, Tiểu đường, Máu khó đông...',
    `severity` ENUM('LOW', 'MEDIUM', 'HIGH', 'CRITICAL') NOT NULL DEFAULT 'MEDIUM',
    `description` TEXT NOT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_alerts_patient` FOREIGN KEY (`patient_id`) REFERENCES `patients` (`id`) ON DELETE CASCADE,
    INDEX `idx_alerts_patient` (`patient_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 3. STAFF & DENTIST MANAGEMENT (NHÂN SỰ & BÁC SĨ NHA KHOA)
-- -----------------------------------------------------------------------------

CREATE TABLE `dentists` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `user_id` BIGINT NOT NULL UNIQUE,
    `employee_code` VARCHAR(30) NOT NULL UNIQUE COMMENT 'VD: BS-001',
    `specialty` VARCHAR(150) NOT NULL DEFAULT 'Nha khoa tổng quát',
    `license_number` VARCHAR(50) NULL COMMENT 'Số chứng chỉ hành nghề',
    `experience_years` INT NULL DEFAULT 0,
    `bio` TEXT NULL COMMENT 'Tiểu sử, kinh nghiệm',
    `consultation_fee` DECIMAL(12,2) NULL DEFAULT 0.00 COMMENT 'Phí khám tư vấn',
    `room_number` VARCHAR(20) NULL,
    `is_active` TINYINT(1) NOT NULL DEFAULT 1,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT `fk_dentists_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `staff` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `user_id` BIGINT NOT NULL UNIQUE,
    `employee_code` VARCHAR(30) NOT NULL UNIQUE COMMENT 'VD: LT-001',
    `department` VARCHAR(100) NOT NULL DEFAULT 'RECEPTION' COMMENT 'RECEPTION, CASHIER, ADMINISTRATION',
    `is_active` TINYINT(1) NOT NULL DEFAULT 1,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT `fk_staff_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `dentist_schedules` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `dentist_id` BIGINT NOT NULL,
    `day_of_week` TINYINT NOT NULL COMMENT '0=Chủ nhật, 1=Thứ hai, ..., 6=Thứ bảy',
    `start_time` TIME NOT NULL,
    `end_time` TIME NOT NULL,
    `slot_duration_minutes` INT NOT NULL DEFAULT 30,
    `is_active` TINYINT(1) NOT NULL DEFAULT 1,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT `fk_schedules_dentist` FOREIGN KEY (`dentist_id`) REFERENCES `dentists` (`id`) ON DELETE CASCADE,
    UNIQUE KEY `uk_dentist_day` (`dentist_id`, `day_of_week`),
    INDEX `idx_dentist_day` (`dentist_id`, `day_of_week`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `dentist_time_offs` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `dentist_id` BIGINT NOT NULL,
    `start_date` DATE NOT NULL,
    `end_date` DATE NOT NULL,
    `reason` VARCHAR(255) NULL,
    `status` ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT `fk_timeoff_dentist` FOREIGN KEY (`dentist_id`) REFERENCES `dentists` (`id`) ON DELETE CASCADE,
    INDEX `idx_timeoff_dates` (`dentist_id`, `start_date`, `end_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 4. SERVICES & PRICING (DỊCH VỤ & BẢNG GIÁ)
-- -----------------------------------------------------------------------------

CREATE TABLE `services` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `name` VARCHAR(200) NOT NULL,
    `category` VARCHAR(100) NOT NULL COMMENT 'Nhóm dịch vụ (text-based, không dùng FK)',
    `description` TEXT NULL,
    `duration_minutes` INT NOT NULL DEFAULT 30,
    `price` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `warranty_months` INT NULL DEFAULT NULL,
    `is_active` TINYINT(1) NOT NULL DEFAULT 1,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX `idx_services_category` (`category`),
    INDEX `idx_services_active` (`is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 5. APPOINTMENTS & QUEUE (LỊCH HẸN & HÀNG CHỜ TIẾP ĐÓN)
-- -----------------------------------------------------------------------------

CREATE TABLE `appointments` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `appointment_code` VARCHAR(30) NOT NULL UNIQUE COMMENT 'VD: LH-20261020-001',
    `patient_id` BIGINT NOT NULL,
    `dentist_id` BIGINT NOT NULL,
    `service_id` BIGINT NULL,
    `appointment_date` DATE NOT NULL,
    `start_time` TIME NOT NULL,
    `end_time` TIME NOT NULL,
    `status` ENUM('SCHEDULED','CONFIRMED','WAITING','CHECKED_IN','IN_PROGRESS','COMPLETED','CANCELLED','NO_SHOW') NOT NULL DEFAULT 'SCHEDULED',
    `priority` ENUM('NORMAL', 'URGENT') NOT NULL DEFAULT 'NORMAL',
    `booked_by` ENUM('PATIENT', 'RECEPTIONIST') NOT NULL DEFAULT 'PATIENT',
    `chief_complaint` VARCHAR(255) NULL COMMENT 'Lý do khám ngắn gọn',
    `notes` TEXT NULL COMMENT 'Ghi chú khi đặt lịch',
    `cancellation_reason` VARCHAR(255) NULL,
    `cancelled_at` TIMESTAMP NULL,
    `checked_in_at` TIMESTAMP NULL,
    `completed_at` TIMESTAMP NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT `fk_apt_patient` FOREIGN KEY (`patient_id`) REFERENCES `patients` (`id`),
    CONSTRAINT `fk_apt_dentist` FOREIGN KEY (`dentist_id`) REFERENCES `dentists` (`id`),
    CONSTRAINT `fk_apt_service` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE SET NULL,
    INDEX `idx_apt_date_dentist` (`appointment_date`, `dentist_id`),
    INDEX `idx_apt_patient` (`patient_id`),
    INDEX `idx_apt_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `appointment_status_logs` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `appointment_id` BIGINT NOT NULL,
    `from_status` VARCHAR(50) NULL,
    `to_status` VARCHAR(50) NOT NULL,
    `changed_by_user_id` BIGINT NULL,
    `note` VARCHAR(255) NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_log_appointment` FOREIGN KEY (`appointment_id`) REFERENCES `appointments` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `queue_entries` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `appointment_id` BIGINT NULL,
    `patient_id` BIGINT NOT NULL,
    `dentist_id` BIGINT NULL,
    `queue_date` DATE NOT NULL,
    `queue_number` INT NOT NULL COMMENT 'Số thứ tự trong ngày',
    `check_in_time` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `called_time` TIMESTAMP NULL,
    `service_start_time` TIMESTAMP NULL,
    `completed_time` TIMESTAMP NULL,
    `status` ENUM('WAITING', 'CALLED', 'SERVING', 'SKIPPED', 'COMPLETED') NOT NULL DEFAULT 'WAITING',
    `room_number` VARCHAR(20) NULL,
    CONSTRAINT `fk_queue_appointment` FOREIGN KEY (`appointment_id`) REFERENCES `appointments` (`id`) ON DELETE SET NULL,
    CONSTRAINT `fk_queue_patient` FOREIGN KEY (`patient_id`) REFERENCES `patients` (`id`),
    CONSTRAINT `fk_queue_dentist` FOREIGN KEY (`dentist_id`) REFERENCES `dentists` (`id`) ON DELETE SET NULL,
    INDEX `idx_queue_daily` (`queue_date`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 6. CLINICAL ENCOUNTERS & TREATMENTS (KHÁM & ĐIỀU TRỊ)
-- -----------------------------------------------------------------------------

CREATE TABLE `encounters` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `appointment_id` BIGINT NULL,
    `patient_id` BIGINT NOT NULL,
    `dentist_id` BIGINT NOT NULL,
    `chief_complaint` TEXT NULL COMMENT 'Lý do khám / Triệu chứng bệnh nhân mô tả',
    `vital_signs_json` JSON NULL COMMENT 'Huyết áp, mạch, nhiệt độ, cân nặng...',
    `diagnosis` TEXT NULL COMMENT 'Chẩn đoán xác định của bác sĩ',
    `treatment_plan` TEXT NULL COMMENT 'Phác đồ điều trị tổng thể',
    `clinical_notes` TEXT NULL COMMENT 'Ghi chú lâm sàng chi tiết',
    `next_appointment_note` VARCHAR(255) NULL COMMENT 'Hướng dẫn tái khám',
    `status` ENUM('IN_PROGRESS', 'COMPLETED') NOT NULL DEFAULT 'IN_PROGRESS',
    `started_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `completed_at` TIMESTAMP NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT `fk_enc_appointment` FOREIGN KEY (`appointment_id`) REFERENCES `appointments` (`id`) ON DELETE SET NULL,
    CONSTRAINT `fk_enc_patient` FOREIGN KEY (`patient_id`) REFERENCES `patients` (`id`),
    CONSTRAINT `fk_enc_dentist` FOREIGN KEY (`dentist_id`) REFERENCES `dentists` (`id`),
    INDEX `idx_enc_patient` (`patient_id`),
    INDEX `idx_enc_dentist` (`dentist_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `odontograms` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `patient_id` BIGINT NOT NULL,
    `encounter_id` BIGINT NOT NULL,
    `tooth_number` INT NOT NULL COMMENT 'Hệ FDI: 11-48 người lớn, 51-85 răng sữa',
    `condition_code` ENUM(
        'HEALTHY', 'CARIES', 'PULPITIS', 'MISSING', 'CROWN',
        'IMPLANT', 'FILLED', 'EXTRACTION_INDICATED', 'PERIODONTAL'
    ) NOT NULL DEFAULT 'HEALTHY',
    `tooth_surface` VARCHAR(10) NULL COMMENT 'O=Nhai, M=Gần, D=Xa, B=Ngoài, L=Trong',
    `notes` VARCHAR(255) NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT `fk_odonto_patient` FOREIGN KEY (`patient_id`) REFERENCES `patients` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_odonto_encounter` FOREIGN KEY (`encounter_id`) REFERENCES `encounters` (`id`) ON DELETE CASCADE,
    INDEX `idx_odonto_patient_tooth` (`patient_id`, `tooth_number`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Bảng treatments: Ghi nhận từng thủ thuật thực hiện trong phiên khám
CREATE TABLE `treatments` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `encounter_id` BIGINT NOT NULL,
    `service_id` BIGINT NULL COMMENT 'Dịch vụ tương ứng (nếu có)',
    `tooth_code` VARCHAR(10) NULL COMMENT 'Mã răng theo FDI (VD: 11, 36)',
    `tooth_surface` VARCHAR(10) NULL COMMENT 'Mặt răng (O, M, D, B, L)',
    `procedure_name` VARCHAR(200) NOT NULL COMMENT 'Tên thủ thuật cụ thể',
    `procedure_note` TEXT NULL COMMENT 'Ghi chú chi tiết thủ thuật',
    `quantity` INT NOT NULL DEFAULT 1,
    `unit_price` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    `total_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    `status` ENUM('PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'PLANNED',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT `fk_treat_encounter` FOREIGN KEY (`encounter_id`) REFERENCES `encounters` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_treat_service` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE SET NULL,
    INDEX `idx_treat_encounter` (`encounter_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Đơn thuốc (đơn giản hóa, mỗi row là 1 thuốc)
CREATE TABLE `prescriptions` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `encounter_id` BIGINT NOT NULL,
    `patient_id` BIGINT NOT NULL,
    `prescribed_by` BIGINT NOT NULL COMMENT 'dentist_id',
    `medication_name` VARCHAR(150) NOT NULL,
    `dosage` VARCHAR(100) NOT NULL COMMENT 'VD: 500mg',
    `frequency` VARCHAR(100) NOT NULL COMMENT 'VD: Ngày 3 lần sau ăn',
    `duration` VARCHAR(50) NOT NULL COMMENT 'VD: 5 ngày',
    `instructions` VARCHAR(255) NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_rx_encounter` FOREIGN KEY (`encounter_id`) REFERENCES `encounters` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_rx_patient` FOREIGN KEY (`patient_id`) REFERENCES `patients` (`id`),
    CONSTRAINT `fk_rx_dentist` FOREIGN KEY (`prescribed_by`) REFERENCES `dentists` (`id`),
    INDEX `idx_rx_encounter` (`encounter_id`),
    INDEX `idx_rx_patient` (`patient_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 7. BILLING, INVOICING & PAYMENTS (HÓA ĐƠN & THANH TOÁN)
-- -----------------------------------------------------------------------------

CREATE TABLE `invoices` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `invoice_number` VARCHAR(30) NOT NULL UNIQUE COMMENT 'VD: INV-202610-123456',
    `patient_id` BIGINT NOT NULL,
    `encounter_id` BIGINT NULL,
    `subtotal` DECIMAL(12, 2) NOT NULL DEFAULT 0.00 COMMENT 'Tổng tiền trước giảm giá',
    `discount_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `discount_note` VARCHAR(255) NULL,
    `tax_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `total_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00 COMMENT 'Tổng tiền phải trả',
    `paid_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `status` ENUM('PENDING', 'PARTIAL', 'PAID', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
    `paid_at` TIMESTAMP NULL,
    `cancel_reason` VARCHAR(255) NULL,
    `created_by` BIGINT NULL COMMENT 'user_id của lễ tân/admin tạo hóa đơn',
    `notes` TEXT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT `fk_inv_patient` FOREIGN KEY (`patient_id`) REFERENCES `patients` (`id`),
    CONSTRAINT `fk_inv_encounter` FOREIGN KEY (`encounter_id`) REFERENCES `encounters` (`id`) ON DELETE SET NULL,
    CONSTRAINT `fk_inv_creator` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
    INDEX `idx_inv_patient` (`patient_id`),
    INDEX `idx_inv_status` (`status`),
    INDEX `idx_inv_date` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `invoice_items` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `invoice_id` BIGINT NOT NULL,
    `treatment_id` BIGINT NULL COMMENT 'Liên kết với treatment đã thực hiện',
    `description` VARCHAR(255) NOT NULL,
    `quantity` INT NOT NULL DEFAULT 1,
    `unit_price` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `total_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    CONSTRAINT `fk_invi_invoice` FOREIGN KEY (`invoice_id`) REFERENCES `invoices` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_invi_treatment` FOREIGN KEY (`treatment_id`) REFERENCES `treatments` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `payments` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `invoice_id` BIGINT NOT NULL,
    `amount` DECIMAL(12, 2) NOT NULL,
    `method` ENUM('CASH', 'CARD', 'TRANSFER', 'INSURANCE') NOT NULL DEFAULT 'CASH',
    `reference_code` VARCHAR(100) NULL COMMENT 'Mã giao dịch ngân hàng/thẻ',
    `received_by` BIGINT NULL COMMENT 'user_id của lễ tân nhận tiền',
    `payment_date` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `notes` VARCHAR(255) NULL,
    CONSTRAINT `fk_pay_invoice` FOREIGN KEY (`invoice_id`) REFERENCES `invoices` (`id`),
    CONSTRAINT `fk_pay_receiver` FOREIGN KEY (`received_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
    INDEX `idx_pay_invoice` (`invoice_id`),
    INDEX `idx_pay_date` (`payment_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 8. AUDIT LOGS & SYSTEM SETTINGS (NHẬT KÝ & THAM SỐ)
-- -----------------------------------------------------------------------------

CREATE TABLE `audit_logs` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `user_id` BIGINT NULL,
    `action` VARCHAR(50) NOT NULL COMMENT 'CREATE, UPDATE, DELETE, LOGIN, CHECK_IN, CANCEL',
    `entity_name` VARCHAR(50) NOT NULL COMMENT 'appointments, encounters, invoices, users...',
    `entity_id` BIGINT NULL,
    `old_values` JSON NULL,
    `new_values` JSON NULL,
    `ip_address` VARCHAR(45) NULL,
    `user_agent` VARCHAR(255) NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_audit_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
    INDEX `idx_audit_user` (`user_id`),
    INDEX `idx_audit_entity` (`entity_name`, `entity_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `system_settings` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `setting_key` VARCHAR(100) NOT NULL UNIQUE,
    `setting_value` TEXT NOT NULL,
    `description` VARCHAR(255) NULL,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 9. INITIAL SEED DATA (DỮ LIỆU KHỞI TẠO CƠ BẢN)
-- -----------------------------------------------------------------------------

INSERT INTO `roles` (`code`, `name`, `description`) VALUES
('PATIENT', 'Bệnh nhân', 'Khách hàng truy cập website đặt lịch và xem hồ sơ cá nhân'),
('RECEPTIONIST', 'Lễ tân phòng khám', 'Tiếp nhận bệnh nhân, quản lý lịch hẹn và điều phối hàng chờ'),
('DENTIST', 'Bác sĩ nha khoa', 'Khám lâm sàng, chẩn đoán, lập phác đồ điều trị và kê đơn'),
('ADMIN', 'Quản trị viên', 'Toàn quyền quản trị nhân sự, dịch vụ, tài chính và cấu hình');

INSERT INTO `system_settings` (`setting_key`, `setting_value`, `description`) VALUES
('CLINIC_NAME', 'Nha Khoa SmileCare', 'Tên chính thức phòng khám'),
('CLINIC_PHONE', '1900 6868', 'Hotline tư vấn đặt lịch'),
('CLINIC_ADDRESS', '123 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh', 'Địa chỉ phòng khám'),
('APPOINTMENT_MIN_HOURS_AHEAD', '2', 'Số giờ tối thiểu đặt lịch trước khi khám'),
('CANCELLATION_MIN_HOURS_AHEAD', '4', 'Số giờ tối thiểu bệnh nhân được phép hủy lịch trước giờ hẹn'),
('DEFAULT_SLOT_MINUTES', '30', 'Thời lượng tiêu chuẩn cho một khung giờ khám'),
('MAX_APPOINTMENTS_PER_SLOT', '1', 'Số lịch tối đa cho mỗi bác sĩ trong một khung giờ');

-- Dữ liệu dịch vụ mẫu
INSERT INTO `services` (`name`, `category`, `description`, `price`, `duration_minutes`, `warranty_months`) VALUES
('Khám tổng quát & Tư vấn', 'Khám & Chẩn đoán', 'Khám răng miệng tổng quát, tư vấn tình trạng và lộ trình điều trị', 200000, 30, NULL),
('Chụp phim X-quang Panorex', 'Khám & Chẩn đoán', 'Chụp phim toàn hàm kỹ thuật số', 250000, 15, NULL),
('Tẩy trắng răng Laser', 'Nha khoa thẩm mỹ', 'Tẩy trắng bằng đèn Laser tại phòng khám', 2500000, 60, NULL),
('Dán sứ Veneer', 'Nha khoa thẩm mỹ', 'Dán mặt sứ thẩm mỹ cho từng răng', 3500000, 90, 60),
('Niềng răng mắc cài kim loại', 'Chỉnh nha', 'Niềng răng với mắc cài kim loại tiêu chuẩn', 18000000, 60, NULL),
('Niềng răng trong suốt Invisalign', 'Chỉnh nha', 'Chỉnh nha bằng khay trong suốt tháo lắp được', 55000000, 60, NULL),
('Cấy ghép Implant (1 trụ)', 'Cấy ghép Implant', 'Cấy trụ Implant và phục hình răng sứ toàn bộ', 22000000, 90, 120),
('Lấy cao răng siêu âm', 'Điều trị tổng quát', 'Vệ sinh răng miệng, cạo vôi bằng đầu siêu âm', 350000, 45, NULL),
('Trám răng Composite', 'Điều trị tổng quát', 'Trám sâu răng bằng nhựa Composite màu răng', 450000, 30, 12),
('Điều trị tủy răng', 'Điều trị tổng quát', 'Điều trị viêm tủy, chữa tủy một hoặc nhiều buổi', 1500000, 60, NULL),
('Nhổ răng thường', 'Tiểu phẫu', 'Nhổ răng đơn giản không biến chứng', 300000, 30, NULL),
('Nhổ răng khôn mọc lệch', 'Tiểu phẫu', 'Phẫu thuật nhổ răng khôn mọc lệch, ngầm bằng Piezotome', 1800000, 60, NULL);
