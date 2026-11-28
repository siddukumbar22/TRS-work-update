-- =====================================================================
-- WorkPulse Platform — Production MySQL Database Schema
-- Compatible with MySQL 8.0+ / MariaDB 10.5+
-- =====================================================================

CREATE DATABASE IF NOT EXISTS `workpulse_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `workpulse_db`;

-- 1. Organizations Table
CREATE TABLE IF NOT EXISTS `organizations` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `name` VARCHAR(255) NOT NULL,
  `code` VARCHAR(64) NOT NULL UNIQUE,
  `employees_count` INT NOT NULL DEFAULT 0,
  `admins_count` INT NOT NULL DEFAULT 0,
  `status` ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_org_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Users Table
CREATE TABLE IF NOT EXISTS `users` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `name` VARCHAR(191) NOT NULL,
  `email` VARCHAR(191) NOT NULL UNIQUE,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('SUPER_ADMIN', 'ADMIN', 'EMPLOYEE') NOT NULL,
  `department` VARCHAR(191) NOT NULL DEFAULT 'General',
  `organization_id` VARCHAR(64) NULL,
  `organization_name` VARCHAR(255) NULL,
  `team_lead` VARCHAR(191) NULL,
  `admin_id` VARCHAR(64) NULL,
  `status` ENUM('Active', 'Inactive', 'Suspended') NOT NULL DEFAULT 'Active',
  `phone` VARCHAR(32) NULL,
  `temporary_password` BOOLEAN NOT NULL DEFAULT FALSE,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_user_email` (`email`),
  INDEX `idx_user_role` (`role`),
  INDEX `idx_user_org` (`organization_id`),
  INDEX `idx_user_admin` (`admin_id`),
  INDEX `idx_user_status` (`status`),
  CONSTRAINT `fk_users_org` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Sessions Table
CREATE TABLE IF NOT EXISTS `sessions` (
  `token` VARCHAR(255) NOT NULL PRIMARY KEY,
  `user_id` VARCHAR(64) NOT NULL,
  `expires_at` DATETIME NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_session_user` (`user_id`),
  INDEX `idx_session_expires` (`expires_at`),
  CONSTRAINT `fk_sessions_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Attendance Records Table
CREATE TABLE IF NOT EXISTS `attendance_records` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `user_id` VARCHAR(64) NOT NULL,
  `user_name` VARCHAR(191) NOT NULL,
  `user_role` ENUM('SUPER_ADMIN', 'ADMIN', 'EMPLOYEE') NOT NULL,
  `department` VARCHAR(191) NOT NULL,
  `date` VARCHAR(10) NOT NULL, -- Format: YYYY-MM-DD
  `check_in_time` VARCHAR(32) NULL,
  `check_out_time` VARCHAR(32) NULL,
  `working_hours` DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
  `status` ENUM('Present', 'Checked In', 'Checked Out', 'On-Duty', 'Absent') NOT NULL DEFAULT 'Present',
  `verification_method` VARCHAR(64) NULL DEFAULT 'GPS',
  `is_on_duty` BOOLEAN NOT NULL DEFAULT FALSE,
  `on_duty_id` VARCHAR(64) NULL,
  `on_duty_purpose` VARCHAR(64) NULL,
  `client_name` VARCHAR(255) NULL,
  `location` VARCHAR(255) NULL,
  `on_duty_status` ENUM('Pending', 'Approved', 'Rejected') NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_att_user_date` (`user_id`, `date`),
  INDEX `idx_att_date` (`date`),
  INDEX `idx_att_status` (`status`),
  CONSTRAINT `fk_attendance_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. On-Duty Requests Table
CREATE TABLE IF NOT EXISTS `on_duty_requests` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `user_id` VARCHAR(64) NOT NULL,
  `user_name` VARCHAR(191) NOT NULL,
  `user_role` ENUM('SUPER_ADMIN', 'ADMIN', 'EMPLOYEE') NOT NULL DEFAULT 'EMPLOYEE',
  `department` VARCHAR(191) NOT NULL,
  `admin_id` VARCHAR(64) NULL,
  `admin_name` VARCHAR(191) NULL,
  `date` VARCHAR(10) NOT NULL, -- Format: YYYY-MM-DD
  `purpose` ENUM('Client Meeting', 'Site Visiting', 'Field Work', 'Customer Demo', 'Other') NOT NULL,
  `client_name` VARCHAR(255) NOT NULL,
  `location` VARCHAR(255) NOT NULL,
  `duration` VARCHAR(64) NOT NULL DEFAULT 'Full Day',
  `hours` DECIMAL(5, 2) NOT NULL DEFAULT 8.00,
  `notes` TEXT NULL,
  `status` ENUM('Pending', 'Approved', 'Rejected') NOT NULL DEFAULT 'Pending',
  `requested_at` VARCHAR(32) NOT NULL,
  `reviewed_at` VARCHAR(32) NULL,
  `reviewed_by` VARCHAR(191) NULL,
  `feedback` TEXT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_od_user` (`user_id`),
  INDEX `idx_od_admin` (`admin_id`),
  INDEX `idx_od_date` (`date`),
  INDEX `idx_od_status` (`status`),
  CONSTRAINT `fk_onduty_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Work Reports Table
CREATE TABLE IF NOT EXISTS `work_reports` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `employee_id` VARCHAR(64) NOT NULL,
  `employee_name` VARCHAR(191) NOT NULL,
  `department` VARCHAR(191) NOT NULL,
  `date` VARCHAR(10) NOT NULL, -- Format: YYYY-MM-DD
  `project` VARCHAR(255) NOT NULL,
  `completed` TEXT NOT NULL,
  `hours` DECIMAL(5, 2) NOT NULL DEFAULT 8.00,
  `blockers` TEXT NULL,
  `next_plan` TEXT NULL,
  `status` ENUM('Draft', 'Pending', 'Approved', 'Changes requested') NOT NULL DEFAULT 'Draft',
  `feedback` TEXT NULL,
  `reviewed_by` VARCHAR(191) NULL,
  `reviewed_at` VARCHAR(32) NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_report_emp` (`employee_id`),
  INDEX `idx_report_date` (`date`),
  INDEX `idx_report_status` (`status`),
  CONSTRAINT `fk_reports_emp` FOREIGN KEY (`employee_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Tasks Table
CREATE TABLE IF NOT EXISTS `tasks` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `title` VARCHAR(255) NOT NULL,
  `employee_id` VARCHAR(64) NOT NULL,
  `employee_name` VARCHAR(191) NOT NULL,
  `project` VARCHAR(255) NOT NULL,
  `due_date` VARCHAR(10) NOT NULL,
  `priority` ENUM('High', 'Medium', 'Low') NOT NULL DEFAULT 'Medium',
  `status` ENUM('To do', 'In progress', 'Completed', 'Blocked') NOT NULL DEFAULT 'To do',
  `progress` INT NOT NULL DEFAULT 0,
  `description` TEXT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_task_emp` (`employee_id`),
  INDEX `idx_task_status` (`status`),
  CONSTRAINT `fk_tasks_emp` FOREIGN KEY (`employee_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Audit Logs Table (Append-Only)
CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `actor` VARCHAR(191) NOT NULL,
  `action` VARCHAR(100) NOT NULL,
  `target` VARCHAR(255) NOT NULL,
  `result` VARCHAR(100) NOT NULL,
  `created_at` VARCHAR(32) NOT NULL,
  INDEX `idx_audit_actor` (`actor`),
  INDEX `idx_audit_action` (`action`),
  INDEX `idx_audit_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Leave Requests Table
CREATE TABLE IF NOT EXISTS `leave_requests` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `user_id` VARCHAR(64) NOT NULL,
  `user_name` VARCHAR(191) NOT NULL,
  `user_role` ENUM('SUPER_ADMIN', 'ADMIN', 'EMPLOYEE') NOT NULL DEFAULT 'EMPLOYEE',
  `department` VARCHAR(191) NOT NULL,
  `admin_id` VARCHAR(64) NULL,
  `admin_name` VARCHAR(191) NULL,
  `leave_type` VARCHAR(64) NOT NULL,
  `start_date` VARCHAR(10) NOT NULL,
  `end_date` VARCHAR(10) NOT NULL,
  `days` DECIMAL(4, 1) NOT NULL DEFAULT 1.0,
  `reason` TEXT NOT NULL,
  `status` ENUM('Pending', 'Approved', 'Rejected') NOT NULL DEFAULT 'Pending',
  `applied_at` VARCHAR(32) NOT NULL,
  `reviewed_at` VARCHAR(32) NULL,
  `reviewed_by` VARCHAR(191) NULL,
  `feedback` TEXT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_leave_user` (`user_id`),
  INDEX `idx_leave_admin` (`admin_id`),
  INDEX `idx_leave_status` (`status`),
  CONSTRAINT `fk_leave_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
