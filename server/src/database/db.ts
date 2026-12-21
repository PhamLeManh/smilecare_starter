import fs from 'fs';
import mysql from 'mysql2/promise';
import { env } from '../config/env';

function buildSslConfig(): mysql.PoolOptions['ssl'] {
  if (!env.DB.SSL) {
    return undefined;
  }

  let ca: string | undefined;
  if (env.DB.SSL_CA) {
    if (fs.existsSync(env.DB.SSL_CA)) {
      ca = fs.readFileSync(env.DB.SSL_CA, 'utf8');
    } else {
      ca = env.DB.SSL_CA.replace(/\\n/g, '\n');
    }
  }

  return {
    rejectUnauthorized: env.DB.SSL_REJECT_UNAUTHORIZED,
    ...(ca ? { ca } : {}),
  };
}

export const pool = mysql.createPool({
  host: env.DB.HOST,
  port: env.DB.PORT,
  user: env.DB.USER,
  password: env.DB.PASSWORD,
  database: env.DB.NAME,
  ssl: buildSslConfig(),
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
  timezone: '+07:00',
  charset: 'utf8mb4',
  dateStrings: true,
});

export async function testDbConnection(): Promise<boolean> {
  try {
    const connection = await pool.getConnection();
    console.log(
      `[Database] Kết nối MySQL thành công tới database: ${env.DB.NAME} (${env.DB.HOST}:${env.DB.PORT}, SSL: ${env.DB.SSL ? 'ON' : 'OFF'})`
    );
    connection.release();
    return true;
  } catch (error: any) {
    console.warn(`[Database Warning] Chưa thể kết nối MySQL (${error.message}). Server vẫn khởi chạy, vui lòng kiểm tra MySQL và database: ${env.DB.NAME}`);
    return false;
  }
}

export async function query<T = any>(sql: string, params: any[] = []): Promise<T[]> {
  const [rows] = await pool.execute(sql, params);
  return rows as T[];
}

export async function ensureFullWeekDentistSchedules(): Promise<void> {
  try {
    await pool.execute(
      `INSERT IGNORE INTO dentist_schedules
         (dentist_id, day_of_week, start_time, end_time, slot_duration_minutes, is_active)
       SELECT d.id, days.day_of_week, '08:00:00', '17:30:00', 30, 1
       FROM dentists d
       CROSS JOIN (
         SELECT 0 AS day_of_week UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL
         SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6
       ) days`
    );
  } catch (error: any) {
    console.warn(`[Database Warning] Không thể đồng bộ lịch tuần mặc định cho bác sĩ: ${error.message}`);
  }
}

export async function ensureClinicalTables(): Promise<void> {
  try {
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS treatment_plans (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        plan_code VARCHAR(30) NOT NULL UNIQUE,
        patient_id BIGINT NOT NULL,
        dentist_id BIGINT NOT NULL,
        encounter_id BIGINT NULL,
        title VARCHAR(255) NOT NULL,
        diagnosis TEXT NULL,
        total_estimated_cost DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
        status ENUM('DRAFT', 'ACTIVE', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'ACTIVE',
        notes TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT fk_tp_patient FOREIGN KEY (patient_id) REFERENCES patients (id) ON DELETE CASCADE,
        CONSTRAINT fk_tp_dentist FOREIGN KEY (dentist_id) REFERENCES dentists (id),
        CONSTRAINT fk_tp_encounter FOREIGN KEY (encounter_id) REFERENCES encounters (id) ON DELETE SET NULL,
        INDEX idx_tp_patient (patient_id),
        INDEX idx_tp_dentist (dentist_id),
        INDEX idx_tp_status (status)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.execute(`
      CREATE TABLE IF NOT EXISTS treatment_plan_sessions (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        plan_id BIGINT NOT NULL,
        session_number INT NOT NULL,
        title VARCHAR(255) NOT NULL,
        service_id BIGINT NULL,
        tooth_code VARCHAR(20) NULL,
        tooth_surface VARCHAR(10) NULL,
        scheduled_date DATE NULL,
        appointment_id BIGINT NULL,
        encounter_id BIGINT NULL,
        estimated_cost DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
        status ENUM('PENDING', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'SKIPPED') NOT NULL DEFAULT 'PENDING',
        notes TEXT NULL,
        completed_at TIMESTAMP NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT fk_tps_plan FOREIGN KEY (plan_id) REFERENCES treatment_plans (id) ON DELETE CASCADE,
        CONSTRAINT fk_tps_service FOREIGN KEY (service_id) REFERENCES services (id) ON DELETE SET NULL,
        CONSTRAINT fk_tps_appointment FOREIGN KEY (appointment_id) REFERENCES appointments (id) ON DELETE SET NULL,
        CONSTRAINT fk_tps_encounter FOREIGN KEY (encounter_id) REFERENCES encounters (id) ON DELETE SET NULL,
        INDEX idx_tps_plan (plan_id, session_number)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // Cho phép lưu sơ đồ răng FDI trực tiếp cho bệnh nhân ngay cả khi chưa gắn encounter_id
    await pool.execute(`
      ALTER TABLE odontograms MODIFY COLUMN encounter_id BIGINT NULL
    `);

    // Bổ sung cột ghi nhận bệnh nhân báo đã chuyển khoản VietQR (trên invoices) nếu chưa có
    const [reportedCol] = await pool.execute<any[]>(
      `SELECT COUNT(*) AS cnt FROM information_schema.columns
       WHERE table_schema = DATABASE() AND table_name = 'invoices' AND column_name = 'transfer_reported_at'`
    );
    if (Number(reportedCol[0]?.cnt || 0) === 0) {
      await pool.execute(`ALTER TABLE invoices ADD COLUMN transfer_reported_at DATETIME NULL`);
    }

    const [reportedRefCol] = await pool.execute<any[]>(
      `SELECT COUNT(*) AS cnt FROM information_schema.columns
       WHERE table_schema = DATABASE() AND table_name = 'invoices' AND column_name = 'transfer_reported_ref'`
    );
    if (Number(reportedRefCol[0]?.cnt || 0) === 0) {
      await pool.execute(`ALTER TABLE invoices ADD COLUMN transfer_reported_ref VARCHAR(100) NULL`);
    }
  } catch (error: any) {
    console.warn(`[Database Warning] Không thể đồng bộ bảng lâm sàng (odontograms / treatment_plans / invoices): ${error.message}`);
  }
}
