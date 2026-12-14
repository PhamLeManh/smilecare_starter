import { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { pool } from '../../database/db';
import { AuthUser } from '../../shared/types';

export const VALID_CONDITIONS = [
  'HEALTHY',
  'CARIES',
  'PULPITIS',
  'MISSING',
  'CROWN',
  'IMPLANT',
  'FILLED',
  'EXTRACTION_INDICATED',
  'PERIODONTAL',
] as const;

export type ToothConditionCode = (typeof VALID_CONDITIONS)[number];

const VALID_SURFACES = new Set(['O', 'M', 'D', 'B', 'L']);

export function isValidFdiToothNumber(num: number): boolean {
  if (!Number.isInteger(num)) return false;
  const adult =
    (num >= 11 && num <= 18) ||
    (num >= 21 && num <= 28) ||
    (num >= 31 && num <= 38) ||
    (num >= 41 && num <= 48);
  const pediatric =
    (num >= 51 && num <= 55) ||
    (num >= 61 && num <= 65) ||
    (num >= 71 && num <= 75) ||
    (num >= 81 && num <= 85);
  return adult || pediatric;
}

export function normalizeToothSurface(surface?: string | null): string | null {
  if (!surface) return null;
  const chars = Array.from(
    new Set(
      surface
        .toUpperCase()
        .split('')
        .filter((ch) => VALID_SURFACES.has(ch))
    )
  );
  if (chars.length === 0) return null;
  return chars.join('').slice(0, 10);
}

export interface SaveToothInput {
  toothNumber: number;
  conditionCode: ToothConditionCode;
  toothSurface?: string | null;
  notes?: string | null;
}

export class OdontogramService {
  // 1. LẤY SƠ ĐỒ RĂNG FDI HIỆN TẠI + LỊCH SỬ THAY ĐỔI CỦA BỆNH NHÂN
  async getPatientOdontogram(patientId: number, currentUser?: AuthUser, encounterId?: number) {
    const [patRows] = await pool.execute<RowDataPacket[]>(
      'SELECT id, user_id, patient_code, full_name, dob, gender FROM patients WHERE id = ? LIMIT 1',
      [patientId]
    );
    if (patRows.length === 0) {
      const err: any = new Error('Hồ sơ bệnh nhân không tồn tại');
      err.statusCode = 404;
      throw err;
    }

    const patient = patRows[0];
    if (currentUser?.role === 'PATIENT' && Number(patient.user_id) !== Number(currentUser.id)) {
      const err: any = new Error('Bạn không có quyền xem sơ đồ răng của bệnh nhân khác');
      err.statusCode = 403;
      throw err;
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT o.*,
              e.started_at AS encounter_date,
              e.diagnosis AS encounter_diagnosis,
              u.full_name AS dentist_name
       FROM odontograms o
       LEFT JOIN encounters e ON o.encounter_id = e.id
       LEFT JOIN dentists d ON e.dentist_id = d.id
       LEFT JOIN users u ON d.user_id = u.id
       WHERE o.patient_id = ?
       ORDER BY o.updated_at DESC, o.id DESC`,
      [patientId]
    );

    const latestByTooth: Record<number, any> = {};
    for (const row of rows) {
      const num = Number(row.tooth_number);
      if (!latestByTooth[num]) {
        latestByTooth[num] = row;
      }
    }

    const encounterTeeth = encounterId
      ? rows.filter((r) => Number(r.encounter_id) === Number(encounterId))
      : [];

    const latestTeeth = Object.values(latestByTooth).sort(
      (a: any, b: any) => Number(a.tooth_number) - Number(b.tooth_number)
    );

    return {
      patient: {
        id: patient.id,
        patientCode: patient.patient_code,
        fullName: patient.full_name,
        dob: patient.dob,
        gender: patient.gender,
      },
      latestTeeth,
      encounterTeeth,
      history: rows.slice(0, 50),
    };
  }

  // 2. BỆNH NHÂN XEM SƠ ĐỒ RĂNG CỦA CHÍNH MÌNH
  async getMyOdontogram(userId: number) {
    const [patRows] = await pool.execute<RowDataPacket[]>(
      'SELECT id FROM patients WHERE user_id = ? LIMIT 1',
      [userId]
    );
    if (patRows.length === 0) {
      throw new Error('Không tìm thấy hồ sơ bệnh nhân');
    }
    return this.getPatientOdontogram(Number(patRows[0].id));
  }

  // 3. LƯU / CẬP NHẬT SƠ ĐỒ RĂNG FDI CHO BỆNH NHÂN
  async savePatientOdontogram(
    patientId: number,
    data: {
      encounterId?: number | null;
      teeth: SaveToothInput[];
    }
  ) {
    if (!Array.isArray(data.teeth) || data.teeth.length === 0) {
      throw new Error('Vui lòng chọn ít nhất một răng cần lưu');
    }

    // Validate toàn bộ răng trước khi mở transaction
    for (const item of data.teeth) {
      const num = Number(item.toothNumber);
      if (!isValidFdiToothNumber(num)) {
        throw new Error(`Số răng FDI không hợp lệ: ${item.toothNumber}`);
      }
      if (!VALID_CONDITIONS.includes(item.conditionCode)) {
        throw new Error(`Mã tình trạng răng không hợp lệ: ${item.conditionCode}`);
      }
    }

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [patRows] = await connection.execute<RowDataPacket[]>(
        'SELECT id FROM patients WHERE id = ? LIMIT 1',
        [patientId]
      );
      if (patRows.length === 0) {
        throw new Error('Hồ sơ bệnh nhân không tồn tại');
      }

      let validEncounterId: number | null = null;
      if (data.encounterId) {
        const [encRows] = await connection.execute<RowDataPacket[]>(
          'SELECT id, patient_id FROM encounters WHERE id = ? LIMIT 1',
          [data.encounterId]
        );
        if (encRows.length === 0 || Number(encRows[0].patient_id) !== Number(patientId)) {
          throw new Error('Phiên khám không tồn tại hoặc không thuộc bệnh nhân này');
        }
        validEncounterId = Number(encRows[0].id);
      }

      for (const item of data.teeth) {
        const toothNumber = Number(item.toothNumber);
        const conditionCode = item.conditionCode;
        const normalizedSurface =
          conditionCode === 'HEALTHY' || conditionCode === 'MISSING'
            ? null
            : normalizeToothSurface(item.toothSurface);
        const notes = item.notes ? item.notes.trim().slice(0, 255) : null;

        if (validEncounterId) {
          const [existing] = await connection.execute<RowDataPacket[]>(
            `SELECT id FROM odontograms
             WHERE patient_id = ? AND encounter_id = ? AND tooth_number = ?
             LIMIT 1`,
            [patientId, validEncounterId, toothNumber]
          );
          if (existing.length > 0) {
            await connection.execute(
              `UPDATE odontograms
               SET condition_code = ?, tooth_surface = ?, notes = ?, updated_at = NOW()
               WHERE id = ?`,
              [conditionCode, normalizedSurface, notes, existing[0].id]
            );
          } else {
            await connection.execute(
              `INSERT INTO odontograms (patient_id, encounter_id, tooth_number, condition_code, tooth_surface, notes)
               VALUES (?, ?, ?, ?, ?, ?)`,
              [patientId, validEncounterId, toothNumber, conditionCode, normalizedSurface, notes]
            );
          }
        } else {
          // Cập nhật bản ghi mới nhất ở chế độ không gắn phiên khám, giữ nguyên snapshot các phiên khám cũ
          const [latestRow] = await connection.execute<RowDataPacket[]>(
            `SELECT id, encounter_id FROM odontograms
             WHERE patient_id = ? AND tooth_number = ?
             ORDER BY updated_at DESC, id DESC
             LIMIT 1`,
            [patientId, toothNumber]
          );

          if (latestRow.length > 0 && latestRow[0].encounter_id === null) {
            await connection.execute(
              `UPDATE odontograms
               SET condition_code = ?, tooth_surface = ?, notes = ?, updated_at = NOW()
               WHERE id = ?`,
              [conditionCode, normalizedSurface, notes, latestRow[0].id]
            );
          } else {
            await connection.execute(
              `INSERT INTO odontograms (patient_id, encounter_id, tooth_number, condition_code, tooth_surface, notes)
               VALUES (?, NULL, ?, ?, ?, ?)`,
              [patientId, toothNumber, conditionCode, normalizedSurface, notes]
            );
          }
        }
      }

      await connection.commit();
      return this.getPatientOdontogram(patientId, undefined, validEncounterId || undefined);
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  }
}

export const odontogramService = new OdontogramService();
