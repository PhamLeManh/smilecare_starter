import { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { pool } from '../../database/db';
import { AuthUser } from '../../shared/types';
import { appointmentService } from '../appointments/appointment.service';

export type PlanStatus = 'DRAFT' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
export type SessionStatus = 'PENDING' | 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'SKIPPED';

const VALID_PLAN_STATUSES: PlanStatus[] = ['DRAFT', 'ACTIVE', 'COMPLETED', 'CANCELLED'];
const VALID_SESSION_STATUSES: SessionStatus[] = ['PENDING', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'SKIPPED'];

export interface TreatmentSessionInput {
  sessionNumber?: number;
  title: string;
  serviceId?: number | null;
  toothCode?: string | null;
  toothSurface?: string | null;
  scheduledDate?: string | null;
  estimatedCost?: number;
  status?: SessionStatus;
  notes?: string | null;
}

export class TreatmentPlanService {
  // Helper: Tính lại tổng chi phí & tiến độ của phác đồ
  private async recalculatePlanTotals(connection: { execute: typeof pool.execute }, planId: number) {
    const [sessions] = await connection.execute<RowDataPacket[]>(
      'SELECT id, status, estimated_cost FROM treatment_plan_sessions WHERE plan_id = ?',
      [planId]
    );

    const activeSessions = sessions.filter((s) => s.status !== 'SKIPPED');
    const totalEstimatedCost = activeSessions.reduce(
      (sum, s) => sum + Number(s.estimated_cost || 0),
      0
    );

    const [planRows] = await connection.execute<RowDataPacket[]>(
      'SELECT status FROM treatment_plans WHERE id = ? LIMIT 1',
      [planId]
    );

    if (planRows.length > 0 && planRows[0].status !== 'CANCELLED' && planRows[0].status !== 'DRAFT') {
      const allDone =
        activeSessions.length > 0 && activeSessions.every((s) => s.status === 'COMPLETED');
      const nextStatus: PlanStatus = allDone ? 'COMPLETED' : 'ACTIVE';

      await connection.execute(
        `UPDATE treatment_plans
         SET total_estimated_cost = ?, status = ?, updated_at = NOW()
         WHERE id = ?`,
        [totalEstimatedCost, nextStatus, planId]
      );
    } else {
      await connection.execute(
        `UPDATE treatment_plans SET total_estimated_cost = ?, updated_at = NOW() WHERE id = ?`,
        [totalEstimatedCost, planId]
      );
    }
  }

  // Helper: Gắn sessions vào danh sách plans
  private async attachSessionsToPlans(plans: RowDataPacket[]) {
    if (plans.length === 0) return [];
    const planIds = plans.map((p) => p.id);
    const placeholders = planIds.map(() => '?').join(',');

    const [sessionRows] = await pool.query<RowDataPacket[]>(
      `SELECT s.*,
              srv.name AS service_name,
              a.appointment_code,
              a.appointment_date AS linked_appointment_date,
              a.start_time AS linked_start_time,
              a.status AS linked_appointment_status
       FROM treatment_plan_sessions s
       LEFT JOIN services srv ON s.service_id = srv.id
       LEFT JOIN appointments a ON s.appointment_id = a.id
       WHERE s.plan_id IN (${placeholders})
       ORDER BY s.session_number ASC, s.id ASC`,
      planIds
    );

    return plans.map((plan) => {
      const sessions = sessionRows.filter((s) => Number(s.plan_id) === Number(plan.id));
      const countableSessions = sessions.filter((s) => s.status !== 'SKIPPED');
      const completedSessions = countableSessions.filter((s) => s.status === 'COMPLETED').length;
      const totalSessions = countableSessions.length;
      const completedCost = countableSessions
        .filter((s) => s.status === 'COMPLETED')
        .reduce((sum, s) => sum + Number(s.estimated_cost || 0), 0);

      return {
        ...plan,
        total_estimated_cost: Number(plan.total_estimated_cost || 0),
        totalSessions,
        completedSessions,
        completedCost,
        progressPercent: totalSessions > 0 ? Math.round((completedSessions / totalSessions) * 100) : 0,
        sessions,
      };
    });
  }

  // 1. TẠO PHÁC ĐỒ ĐIỀU TRỊ NHIỀU BUỔI
  async createPlan(data: {
    patientId: number;
    dentistId: number;
    encounterId?: number | null;
    title: string;
    diagnosis?: string | null;
    status?: PlanStatus;
    notes?: string | null;
    sessions: TreatmentSessionInput[];
  }) {
    if (!data.title || !data.title.trim()) {
      throw new Error('Tên phác đồ điều trị là bắt buộc');
    }
    if (!Array.isArray(data.sessions) || data.sessions.length === 0) {
      throw new Error('Phác đồ phải có ít nhất 1 buổi điều trị');
    }

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [patRows] = await connection.execute<RowDataPacket[]>(
        'SELECT id FROM patients WHERE id = ? LIMIT 1',
        [data.patientId]
      );
      if (patRows.length === 0) throw new Error('Hồ sơ bệnh nhân không tồn tại');

      if (data.encounterId) {
        const [encRows] = await connection.execute<RowDataPacket[]>(
          'SELECT id, patient_id FROM encounters WHERE id = ? LIMIT 1',
          [data.encounterId]
        );
        if (encRows.length === 0 || Number(encRows[0].patient_id) !== Number(data.patientId)) {
          throw new Error('Phiên khám không khớp với bệnh nhân');
        }
      }

      const planStatus: PlanStatus =
        data.status && VALID_PLAN_STATUSES.includes(data.status) ? data.status : 'ACTIVE';

      const tempCode = `PD-TMP-${Date.now()}`;
      const [planRes] = await connection.execute<ResultSetHeader>(
        `INSERT INTO treatment_plans (
           plan_code, patient_id, dentist_id, encounter_id, title, diagnosis, total_estimated_cost, status, notes
         ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`,
        [
          tempCode,
          data.patientId,
          data.dentistId,
          data.encounterId || null,
          data.title.trim(),
          data.diagnosis?.trim() || null,
          planStatus,
          data.notes?.trim() || null,
        ]
      );

      const planId = planRes.insertId;
      const planCode = `PD-${new Date().getFullYear()}-${String(planId).padStart(4, '0')}`;
      await connection.execute('UPDATE treatment_plans SET plan_code = ? WHERE id = ?', [planCode, planId]);

      for (let i = 0; i < data.sessions.length; i++) {
        const sess = data.sessions[i];
        if (!sess.title || !sess.title.trim()) {
          throw new Error(`Buổi điều trị #${i + 1} chưa có tên công việc`);
        }

        let estimatedCost = sess.estimatedCost !== undefined ? Number(sess.estimatedCost) : NaN;
        if (Number.isNaN(estimatedCost) && sess.serviceId) {
          const [srvRows] = await connection.execute<RowDataPacket[]>(
            'SELECT price FROM services WHERE id = ? LIMIT 1',
            [sess.serviceId]
          );
          estimatedCost = srvRows.length > 0 ? Number(srvRows[0].price || 0) : 0;
        }
        if (Number.isNaN(estimatedCost) || estimatedCost < 0) {
          estimatedCost = 0;
        }

        const sessStatus: SessionStatus =
          sess.status && VALID_SESSION_STATUSES.includes(sess.status)
            ? sess.status
            : sess.scheduledDate
            ? 'SCHEDULED'
            : 'PENDING';

        await connection.execute(
          `INSERT INTO treatment_plan_sessions (
             plan_id, session_number, title, service_id, tooth_code, tooth_surface,
             scheduled_date, estimated_cost, status, notes, completed_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            planId,
            sess.sessionNumber || i + 1,
            sess.title.trim(),
            sess.serviceId || null,
            sess.toothCode?.trim() || null,
            sess.toothSurface?.trim() || null,
            sess.scheduledDate || null,
            estimatedCost,
            sessStatus,
            sess.notes?.trim() || null,
            sessStatus === 'COMPLETED' ? new Date() : null,
          ]
        );
      }

      await this.recalculatePlanTotals(connection, planId);
      await connection.commit();
      return this.getPlanById(planId);
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  }

  // 2. DANH SÁCH PHÁC ĐỒ
  async listPlans(
    currentUser: AuthUser,
    dentistId: number | null,
    filters: { patientId?: number; status?: string; search?: string }
  ) {
    let where = 'WHERE 1=1';
    const params: any[] = [];

    if (currentUser.role === 'DENTIST' && dentistId && !filters.patientId) {
      where += ' AND tp.dentist_id = ?';
      params.push(dentistId);
    }

    if (filters.patientId) {
      where += ' AND tp.patient_id = ?';
      params.push(filters.patientId);
    }

    if (filters.status && VALID_PLAN_STATUSES.includes(filters.status as PlanStatus)) {
      where += ' AND tp.status = ?';
      params.push(filters.status);
    }

    if (filters.search && filters.search.trim()) {
      const like = `%${filters.search.trim()}%`;
      where += ' AND (tp.title LIKE ? OR tp.plan_code LIKE ? OR p.full_name LIKE ? OR p.patient_code LIKE ?)';
      params.push(like, like, like, like);
    }

    const [plans] = await pool.query<RowDataPacket[]>(
      `SELECT tp.*,
              p.patient_code, p.full_name AS patient_name, p.phone AS patient_phone,
              up.avatar_url AS patient_avatar_url,
              u.full_name AS dentist_name, d.specialty AS dentist_specialty
       FROM treatment_plans tp
       JOIN patients p ON tp.patient_id = p.id
       LEFT JOIN users up ON p.user_id = up.id
       JOIN dentists d ON tp.dentist_id = d.id
       JOIN users u ON d.user_id = u.id
       ${where}
       ORDER BY FIELD(tp.status, 'ACTIVE', 'DRAFT', 'COMPLETED', 'CANCELLED'), tp.created_at DESC`,
      params
    );

    return this.attachSessionsToPlans(plans);
  }

  // 3. BỆNH NHÂN XEM PHÁC ĐỒ ĐIỀU TRỊ CỦA CHÍNH MÌNH
  async getMyPlans(userId: number) {
    const [patRows] = await pool.execute<RowDataPacket[]>(
      'SELECT id FROM patients WHERE user_id = ? LIMIT 1',
      [userId]
    );
    if (patRows.length === 0) return [];

    const [plans] = await pool.query<RowDataPacket[]>(
      `SELECT tp.*,
              p.patient_code, p.full_name AS patient_name,
              u.full_name AS dentist_name, d.specialty AS dentist_specialty
       FROM treatment_plans tp
       JOIN patients p ON tp.patient_id = p.id
       JOIN dentists d ON tp.dentist_id = d.id
       JOIN users u ON d.user_id = u.id
       WHERE tp.patient_id = ? AND tp.status != 'DRAFT'
       ORDER BY FIELD(tp.status, 'ACTIVE', 'COMPLETED', 'CANCELLED'), tp.created_at DESC`,
      [patRows[0].id]
    );

    return this.attachSessionsToPlans(plans);
  }

  // 4. CHI TIẾT 1 PHÁC ĐỒ
  async getPlanById(planId: number, currentUser?: AuthUser) {
    const [plans] = await pool.query<RowDataPacket[]>(
      `SELECT tp.*,
              p.user_id AS patient_user_id,
              p.patient_code, p.full_name AS patient_name, p.phone AS patient_phone,
              up.avatar_url AS patient_avatar_url,
              u.full_name AS dentist_name, d.specialty AS dentist_specialty
       FROM treatment_plans tp
       JOIN patients p ON tp.patient_id = p.id
       LEFT JOIN users up ON p.user_id = up.id
       JOIN dentists d ON tp.dentist_id = d.id
       JOIN users u ON d.user_id = u.id
       WHERE tp.id = ?
       LIMIT 1`,
      [planId]
    );

    if (plans.length === 0) {
      const err: any = new Error('Phác đồ điều trị không tồn tại');
      err.statusCode = 404;
      throw err;
    }

    if (currentUser?.role === 'PATIENT' && Number(plans[0].patient_user_id) !== Number(currentUser.id)) {
      const err: any = new Error('Bạn không có quyền xem phác đồ điều trị của bệnh nhân khác');
      err.statusCode = 403;
      throw err;
    }

    const enriched = await this.attachSessionsToPlans(plans);
    return enriched[0];
  }

  // 5. CẬP NHẬT THÔNG TIN CHUNG PHÁC ĐỒ
  async updatePlan(
    planId: number,
    dentistId: number | null,
    isAdmin: boolean,
    data: { title?: string; diagnosis?: string; status?: PlanStatus; notes?: string }
  ) {
    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT id, dentist_id FROM treatment_plans WHERE id = ? LIMIT 1',
      [planId]
    );
    if (rows.length === 0) throw new Error('Phác đồ không tồn tại');
    if (!isAdmin && Number(rows[0].dentist_id) !== Number(dentistId)) {
      const err: any = new Error('Bạn không có quyền chỉnh sửa phác đồ này');
      err.statusCode = 403;
      throw err;
    }

    const fields: string[] = [];
    const values: any[] = [];
    if (data.title !== undefined) { fields.push('title = ?'); values.push(data.title.trim()); }
    if (data.diagnosis !== undefined) { fields.push('diagnosis = ?'); values.push(data.diagnosis || null); }
    if (data.status !== undefined && VALID_PLAN_STATUSES.includes(data.status)) {
      fields.push('status = ?');
      values.push(data.status);
    }
    if (data.notes !== undefined) { fields.push('notes = ?'); values.push(data.notes || null); }

    if (fields.length === 0) throw new Error('Không có dữ liệu để cập nhật');
    fields.push('updated_at = NOW()');
    values.push(planId);

    await pool.execute(`UPDATE treatment_plans SET ${fields.join(', ')} WHERE id = ?`, values);
    return this.getPlanById(planId);
  }

  // 6. THÊM BUỔI ĐIỀU TRỊ VÀO PHÁC ĐỒ
  async addSession(
    planId: number,
    dentistId: number | null,
    isAdmin: boolean,
    sess: TreatmentSessionInput
  ) {
    if (!sess.title || !sess.title.trim()) throw new Error('Tên buổi điều trị là bắt buộc');

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [planRows] = await connection.execute<RowDataPacket[]>(
        'SELECT id, dentist_id, status FROM treatment_plans WHERE id = ? LIMIT 1',
        [planId]
      );
      if (planRows.length === 0) throw new Error('Phác đồ không tồn tại');
      if (!isAdmin && Number(planRows[0].dentist_id) !== Number(dentistId)) {
        const err: any = new Error('Bạn không có quyền chỉnh sửa phác đồ này');
        err.statusCode = 403;
        throw err;
      }

      const [maxRows] = await connection.execute<RowDataPacket[]>(
        'SELECT COALESCE(MAX(session_number), 0) AS max_num FROM treatment_plan_sessions WHERE plan_id = ?',
        [planId]
      );
      const nextNum = sess.sessionNumber || Number(maxRows[0].max_num || 0) + 1;

      let estimatedCost = sess.estimatedCost !== undefined ? Number(sess.estimatedCost) : NaN;
      if (Number.isNaN(estimatedCost) && sess.serviceId) {
        const [srvRows] = await connection.execute<RowDataPacket[]>(
          'SELECT price FROM services WHERE id = ? LIMIT 1',
          [sess.serviceId]
        );
        estimatedCost = srvRows.length > 0 ? Number(srvRows[0].price || 0) : 0;
      }
      if (Number.isNaN(estimatedCost) || estimatedCost < 0) estimatedCost = 0;

      const sessStatus: SessionStatus =
        sess.status && VALID_SESSION_STATUSES.includes(sess.status)
          ? sess.status
          : sess.scheduledDate
          ? 'SCHEDULED'
          : 'PENDING';

      await connection.execute(
        `INSERT INTO treatment_plan_sessions (
           plan_id, session_number, title, service_id, tooth_code, tooth_surface,
           scheduled_date, estimated_cost, status, notes, completed_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          planId,
          nextNum,
          sess.title.trim(),
          sess.serviceId || null,
          sess.toothCode?.trim() || null,
          sess.toothSurface?.trim() || null,
          sess.scheduledDate || null,
          estimatedCost,
          sessStatus,
          sess.notes?.trim() || null,
          sessStatus === 'COMPLETED' ? new Date() : null,
        ]
      );

      await this.recalculatePlanTotals(connection, planId);
      await connection.commit();
      return this.getPlanById(planId);
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  }

  // 7. CẬP NHẬT BUỔI ĐIỀU TRỊ
  async updateSession(
    planId: number,
    sessionId: number,
    dentistId: number | null,
    isAdmin: boolean,
    data: Partial<TreatmentSessionInput> & { encounterId?: number | null; appointmentId?: number | null }
  ) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [rows] = await connection.execute<RowDataPacket[]>(
        `SELECT s.id, tp.dentist_id
         FROM treatment_plan_sessions s
         JOIN treatment_plans tp ON s.plan_id = tp.id
         WHERE s.id = ? AND s.plan_id = ? LIMIT 1`,
        [sessionId, planId]
      );
      if (rows.length === 0) throw new Error('Buổi điều trị không tồn tại');
      if (!isAdmin && Number(rows[0].dentist_id) !== Number(dentistId)) {
        const err: any = new Error('Bạn không có quyền cập nhật buổi điều trị này');
        err.statusCode = 403;
        throw err;
      }

      const fields: string[] = [];
      const values: any[] = [];
      if (data.title !== undefined) { fields.push('title = ?'); values.push(data.title.trim()); }
      if (data.serviceId !== undefined) { fields.push('service_id = ?'); values.push(data.serviceId || null); }
      if (data.toothCode !== undefined) { fields.push('tooth_code = ?'); values.push(data.toothCode || null); }
      if (data.toothSurface !== undefined) { fields.push('tooth_surface = ?'); values.push(data.toothSurface || null); }
      if (data.scheduledDate !== undefined) { fields.push('scheduled_date = ?'); values.push(data.scheduledDate || null); }
      if (data.estimatedCost !== undefined) { fields.push('estimated_cost = ?'); values.push(Math.max(0, Number(data.estimatedCost))); }
      if (data.notes !== undefined) { fields.push('notes = ?'); values.push(data.notes || null); }
      if (data.encounterId !== undefined) { fields.push('encounter_id = ?'); values.push(data.encounterId || null); }
      if (data.appointmentId !== undefined) { fields.push('appointment_id = ?'); values.push(data.appointmentId || null); }
      if (data.status !== undefined) {
        if (!VALID_SESSION_STATUSES.includes(data.status)) {
          throw new Error('Trạng thái buổi điều trị không hợp lệ');
        }
        fields.push('status = ?');
        values.push(data.status);
        fields.push('completed_at = ?');
        values.push(data.status === 'COMPLETED' ? new Date() : null);
      }

      if (fields.length === 0) throw new Error('Không có thông tin để cập nhật');
      fields.push('updated_at = NOW()');
      values.push(sessionId);

      await connection.execute(
        `UPDATE treatment_plan_sessions SET ${fields.join(', ')} WHERE id = ?`,
        values
      );

      await this.recalculatePlanTotals(connection, planId);
      await connection.commit();
      return this.getPlanById(planId);
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  }

  // 8. XÓA BUỔI ĐIỀU TRỊ
  async deleteSession(planId: number, sessionId: number, dentistId: number | null, isAdmin: boolean) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [rows] = await connection.execute<RowDataPacket[]>(
        `SELECT s.id, tp.dentist_id
         FROM treatment_plan_sessions s
         JOIN treatment_plans tp ON s.plan_id = tp.id
         WHERE s.id = ? AND s.plan_id = ? LIMIT 1`,
        [sessionId, planId]
      );
      if (rows.length === 0) throw new Error('Buổi điều trị không tồn tại');
      if (!isAdmin && Number(rows[0].dentist_id) !== Number(dentistId)) {
        const err: any = new Error('Bạn không có quyền xóa buổi điều trị này');
        err.statusCode = 403;
        throw err;
      }

      const [countRows] = await connection.execute<RowDataPacket[]>(
        'SELECT COUNT(*) AS cnt FROM treatment_plan_sessions WHERE plan_id = ?',
        [planId]
      );
      if (Number(countRows[0].cnt) <= 1) {
        throw new Error('Phác đồ phải có ít nhất 1 buổi điều trị');
      }

      await connection.execute('DELETE FROM treatment_plan_sessions WHERE id = ? AND plan_id = ?', [
        sessionId,
        planId,
      ]);
      await this.recalculatePlanTotals(connection, planId);
      await connection.commit();
      return this.getPlanById(planId);
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  }

  // 9. ĐẶT LỊCH HẸN TRỰC TIẾP CHO MỘT BUỔI TRONG PHÁC ĐỒ
  async scheduleAppointmentForSession(
    planId: number,
    sessionId: number,
    currentUser: AuthUser,
    dentistId: number | null,
    data: { appointmentDate: string; startTime: string; serviceId?: number; notes?: string }
  ) {
    const isAdmin = currentUser.role === 'ADMIN';
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT s.*, tp.patient_id, tp.dentist_id, tp.title AS plan_title, tp.plan_code
       FROM treatment_plan_sessions s
       JOIN treatment_plans tp ON s.plan_id = tp.id
       WHERE s.id = ? AND s.plan_id = ? LIMIT 1`,
      [sessionId, planId]
    );
    if (rows.length === 0) throw new Error('Buổi điều trị không tồn tại');

    const sess = rows[0];
    if (!isAdmin && currentUser.role === 'DENTIST' && Number(sess.dentist_id) !== Number(dentistId)) {
      const err: any = new Error('Bạn không có quyền đặt lịch cho phác đồ này');
      err.statusCode = 403;
      throw err;
    }

    let effectiveServiceId = data.serviceId || sess.service_id;
    if (!effectiveServiceId) {
      const [srvRows] = await pool.execute<RowDataPacket[]>(
        'SELECT id FROM services WHERE is_active = 1 ORDER BY id ASC LIMIT 1'
      );
      if (srvRows.length === 0) throw new Error('Chưa có dịch vụ nào để tạo lịch hẹn');
      effectiveServiceId = Number(srvRows[0].id);
    }

    const bookingNotes =
      data.notes?.trim() ||
      `Phác đồ ${sess.plan_code} - Buổi ${sess.session_number}: ${sess.title}${sess.tooth_code ? ` (Răng ${sess.tooth_code})` : ''}`;

    const booked = await appointmentService.bookAppointment(
      { ...currentUser, role: 'RECEPTIONIST' },
      {
        dentistId: Number(sess.dentist_id),
        serviceId: Number(effectiveServiceId),
        appointmentDate: data.appointmentDate,
        startTime: data.startTime,
        patientId: Number(sess.patient_id),
        bookingNotes,
      }
    );

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.execute(
        `UPDATE treatment_plan_sessions
         SET appointment_id = ?, scheduled_date = ?, status = 'SCHEDULED', updated_at = NOW()
         WHERE id = ?`,
        [booked.id, data.appointmentDate, sessionId]
      );
      await this.recalculatePlanTotals(connection, planId);
      await connection.commit();
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }

    return {
      appointment: booked,
      plan: await this.getPlanById(planId),
    };
  }
}

export const treatmentPlanService = new TreatmentPlanService();
