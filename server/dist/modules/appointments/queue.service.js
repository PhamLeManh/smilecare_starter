"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.queueService = exports.QueueService = void 0;
const db_1 = require("../../database/db");
class QueueService {
    // 1. CHECK-IN BỆNH NHÂN & CẤP SỐ THỨ TỰ HÀNG CHỜ TRONG NGÀY
    async checkIn(currentUser, data) {
        const connection = await db_1.pool.getConnection();
        try {
            await connection.beginTransaction();
            let patientId = data.patientId;
            let dentistId = data.dentistId;
            let appointmentCode = undefined;
            // a. Nếu check-in từ lịch hẹn đã đặt trước
            if (data.appointmentId) {
                const [aptRows] = await connection.execute(`SELECT id, appointment_code, patient_id, dentist_id, appointment_date, status
           FROM appointments
           WHERE id = ? FOR UPDATE`, [data.appointmentId]);
                if (aptRows.length === 0) {
                    throw new Error('Lịch hẹn không tồn tại');
                }
                const apt = aptRows[0];
                // Kiểm tra xem đã check-in chưa
                const [existingQueue] = await connection.execute('SELECT id, queue_number, status FROM queue_entries WHERE appointment_id = ? AND queue_date = CURDATE()', [data.appointmentId]);
                if (existingQueue.length > 0) {
                    throw new Error(`Bệnh nhân này đã được check-in hôm nay với số thứ tự #${existingQueue[0].queue_number}`);
                }
                patientId = apt.patient_id;
                dentistId = apt.dentist_id;
                appointmentCode = apt.appointment_code;
                // Cập nhật trạng thái lịch hẹn thành CHECKED_IN
                await connection.execute("UPDATE appointments SET status = 'CHECKED_IN' WHERE id = ?", [data.appointmentId]);
                // Ghi log trạng thái lịch hẹn
                await connection.execute(`INSERT INTO appointment_status_logs (appointment_id, from_status, to_status, changed_by_user_id, note)
           VALUES (?, ?, 'CHECKED_IN', ?, 'Bệnh nhân đã đến phòng khám và check-in vào hàng chờ')`, [data.appointmentId, apt.status, currentUser.id]);
            }
            if (!patientId) {
                throw new Error('Không xác định được thông tin bệnh nhân để check-in');
            }
            // b. Lấy thông tin chi tiết bệnh nhân
            const [patientRows] = await connection.execute('SELECT full_name, patient_code, phone FROM patients WHERE id = ?', [patientId]);
            if (patientRows.length === 0) {
                throw new Error('Hồ sơ bệnh nhân không tồn tại');
            }
            // c. Tự động tính số thứ tự tiếp theo trong ngày (Queue Number)
            const [queueNumRows] = await connection.execute('SELECT COALESCE(MAX(queue_number), 0) + 1 AS next_queue_number FROM queue_entries WHERE queue_date = CURDATE() FOR UPDATE');
            const nextQueueNumber = queueNumRows[0].next_queue_number;
            // d. Thêm vào bảng queue_entries
            const [insertQueueResult] = await connection.execute(`INSERT INTO queue_entries (
          appointment_id, patient_id, dentist_id, queue_date,
          queue_number, check_in_time, status, room_number
        ) VALUES (?, ?, ?, CURDATE(), ?, NOW(), 'WAITING', ?)`, [
                data.appointmentId || null,
                patientId,
                dentistId || null,
                nextQueueNumber,
                data.roomNumber || null,
            ]);
            await connection.commit();
            return {
                queueId: insertQueueResult.insertId,
                queueNumber: nextQueueNumber,
                patientId,
                patientCode: patientRows[0].patient_code,
                patientName: patientRows[0].full_name,
                patientPhone: patientRows[0].phone,
                appointmentId: data.appointmentId,
                appointmentCode,
                dentistId,
                roomNumber: data.roomNumber,
                status: 'WAITING',
                checkInTime: new Date().toISOString(),
                message: `Tiếp nhận bệnh nhân thành công! Số thứ tự khám: #${nextQueueNumber}`,
            };
        }
        catch (error) {
            await connection.rollback();
            throw error;
        }
        finally {
            connection.release();
        }
    }
    // 2. LẤY DANH SÁCH HÀNG CHỜ HÔM NAY (LIVE QUEUE VIEW)
    async getTodayQueue(filters) {
        let sql = `
      SELECT 
        q.id, q.queue_number, q.queue_date, q.status, q.room_number,
        q.check_in_time, q.called_time, q.service_start_time, q.completed_time,
        TIMESTAMPDIFF(MINUTE, q.check_in_time, NOW()) as waiting_minutes,
        p.id as patient_id, p.patient_code, p.full_name as patient_name, p.phone as patient_phone,
        a.id as appointment_id, a.appointment_code, a.start_time as appointment_time,
        d.id as dentist_id, d.employee_code as dentist_code, ud.full_name as dentist_name,
        s.name as service_name
      FROM queue_entries q
      JOIN patients p ON q.patient_id = p.id
      LEFT JOIN appointments a ON q.appointment_id = a.id
      LEFT JOIN services s ON a.service_id = s.id
      LEFT JOIN dentists d ON q.dentist_id = d.id
      LEFT JOIN users ud ON d.user_id = ud.id
      WHERE q.queue_date = CURDATE()
    `;
        const params = [];
        if (filters?.dentistId) {
            sql += ' AND q.dentist_id = ?';
            params.push(filters.dentistId);
        }
        if (filters?.status) {
            sql += ' AND q.status = ?';
            params.push(filters.status);
        }
        // Sắp xếp: Ưu tiên CALLED/SERVING lên trước, tiếp đến WAITING theo số thứ tự
        sql += `
      ORDER BY 
        CASE q.status
          WHEN 'SERVING' THEN 1
          WHEN 'CALLED' THEN 2
          WHEN 'WAITING' THEN 3
          WHEN 'SKIPPED' THEN 4
          WHEN 'COMPLETED' THEN 5
          ELSE 6
        END ASC,
        q.queue_number ASC
    `;
        const [entries] = await db_1.pool.execute(sql, params);
        // Tính thống kê tổng quan hàng chờ hôm nay
        const [statsRows] = await db_1.pool.execute(`SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'WAITING' THEN 1 ELSE 0 END) as waiting_count,
        SUM(CASE WHEN status = 'CALLED' THEN 1 ELSE 0 END) as called_count,
        SUM(CASE WHEN status = 'SERVING' THEN 1 ELSE 0 END) as serving_count,
        SUM(CASE WHEN status = 'COMPLETED' THEN 1 ELSE 0 END) as completed_count,
        SUM(CASE WHEN status = 'SKIPPED' THEN 1 ELSE 0 END) as skipped_count
       FROM queue_entries
       WHERE queue_date = CURDATE()`);
        const stats = statsRows[0];
        return {
            stats: {
                total: Number(stats.total || 0),
                waiting: Number(stats.waiting_count || 0),
                called: Number(stats.called_count || 0),
                serving: Number(stats.serving_count || 0),
                completed: Number(stats.completed_count || 0),
                skipped: Number(stats.skipped_count || 0),
            },
            queue: entries,
        };
    }
    // 3. GỌI BỆNH NHÂN VÀO PHÒNG KHÁM (STATUS: CALLED)
    async callPatient(queueId, roomNumber) {
        const connection = await db_1.pool.getConnection();
        try {
            await connection.beginTransaction();
            const [rows] = await connection.execute('SELECT id, queue_number, status, appointment_id FROM queue_entries WHERE id = ? FOR UPDATE', [queueId]);
            if (rows.length === 0) {
                throw new Error('Không tìm thấy lượt chờ trong hàng');
            }
            const queueEntry = rows[0];
            await connection.execute(`UPDATE queue_entries 
         SET status = 'CALLED', called_time = NOW(), room_number = COALESCE(?, room_number)
         WHERE id = ?`, [roomNumber || null, queueId]);
            await connection.commit();
            return {
                queueId,
                queueNumber: queueEntry.queue_number,
                status: 'CALLED',
                roomNumber,
                message: `Đã gọi số #${queueEntry.queue_number} vào ${roomNumber || 'phòng khám'}`,
            };
        }
        catch (error) {
            await connection.rollback();
            throw error;
        }
        finally {
            connection.release();
        }
    }
    // 4. BẮT ĐẦU KHÁM (STATUS: SERVING)
    async startService(queueId) {
        const connection = await db_1.pool.getConnection();
        try {
            await connection.beginTransaction();
            const [rows] = await connection.execute('SELECT id, queue_number, appointment_id, status FROM queue_entries WHERE id = ? FOR UPDATE', [queueId]);
            if (rows.length === 0) {
                throw new Error('Lượt chờ không tồn tại');
            }
            const queueEntry = rows[0];
            await connection.execute("UPDATE queue_entries SET status = 'SERVING', service_start_time = NOW() WHERE id = ?", [queueId]);
            // Nếu có liên kết với lịch hẹn, chuyển trạng thái lịch hẹn sang IN_PROGRESS
            if (queueEntry.appointment_id) {
                await connection.execute("UPDATE appointments SET status = 'IN_PROGRESS' WHERE id = ?", [queueEntry.appointment_id]);
            }
            await connection.commit();
            return {
                queueId,
                queueNumber: queueEntry.queue_number,
                status: 'SERVING',
                message: `Bắt đầu khám cho số #${queueEntry.queue_number}`,
            };
        }
        catch (error) {
            await connection.rollback();
            throw error;
        }
        finally {
            connection.release();
        }
    }
    // 5. HOÀN THÀNH LƯỢT KHÁM (STATUS: COMPLETED)
    async completeService(queueId) {
        const connection = await db_1.pool.getConnection();
        try {
            await connection.beginTransaction();
            const [rows] = await connection.execute('SELECT id, queue_number, appointment_id FROM queue_entries WHERE id = ? FOR UPDATE', [queueId]);
            if (rows.length === 0) {
                throw new Error('Lượt chờ không tồn tại');
            }
            const queueEntry = rows[0];
            await connection.execute("UPDATE queue_entries SET status = 'COMPLETED', completed_time = NOW() WHERE id = ?", [queueId]);
            if (queueEntry.appointment_id) {
                await connection.execute("UPDATE appointments SET status = 'COMPLETED' WHERE id = ?", [queueEntry.appointment_id]);
            }
            await connection.commit();
            return {
                queueId,
                queueNumber: queueEntry.queue_number,
                status: 'COMPLETED',
                message: `Hoàn tất lượt khám số #${queueEntry.queue_number}`,
            };
        }
        catch (error) {
            await connection.rollback();
            throw error;
        }
        finally {
            connection.release();
        }
    }
    // 6. BỎ QUA DO BỆNH NHÂN VẮNG MẶT (STATUS: SKIPPED)
    async skipPatient(queueId) {
        const [rows] = await db_1.pool.execute('SELECT id, queue_number, appointment_id FROM queue_entries WHERE id = ?', [queueId]);
        if (rows.length === 0) {
            throw new Error('Lượt chờ không tồn tại');
        }
        const queueEntry = rows[0];
        await db_1.pool.execute("UPDATE queue_entries SET status = 'SKIPPED' WHERE id = ?", [queueId]);
        return {
            queueId,
            queueNumber: queueEntry.queue_number,
            status: 'SKIPPED',
            message: `Đã bỏ qua số #${queueEntry.queue_number} do không có mặt`,
        };
    }
}
exports.QueueService = QueueService;
exports.queueService = new QueueService();
