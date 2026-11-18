"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.runSeeds = runSeeds;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const db_1 = require("../db");
async function runSeeds() {
    const connection = await db_1.pool.getConnection();
    try {
        await connection.beginTransaction();
        console.log('[Seed] Đang khởi tạo dữ liệu mẫu...');
        // 1. Mật khẩu mặc định: 123456
        const passwordHash = await bcryptjs_1.default.hash('123456', 10);
        // 2. Lấy role ids
        const [roles] = await connection.execute('SELECT id, code FROM roles');
        const roleMap = {};
        for (const r of roles) {
            roleMap[r.code] = r.id;
        }
        // 3. Tạo/Cập nhật User & Profile cho từng vai trò
        // 3.1 BỆNH NHÂN (id = 1)
        const [patientUsers] = await connection.execute('SELECT id FROM users WHERE phone = ? OR email = ? LIMIT 1', ['0799079636', 'phamlemanh07022005@gmail.com']);
        let patientUserId;
        if (patientUsers.length === 0) {
            const [uRes] = await connection.execute(`INSERT INTO users (role_id, email, phone, password_hash, full_name, status, phone_verified_at)
         VALUES (?, 'phamlemanh07022005@gmail.com', '0799079636', ?, 'Phạm Lê Mạnh', 'ACTIVE', NOW())`, [roleMap['PATIENT'], passwordHash]);
            patientUserId = uRes.insertId;
        }
        else {
            patientUserId = patientUsers[0].id;
            await connection.execute('UPDATE users SET password_hash = ?, status = "ACTIVE" WHERE id = ?', [passwordHash, patientUserId]);
        }
        // Đảm bảo hồ sơ bệnh nhân tồn tại
        const [existingPatients] = await connection.execute('SELECT id FROM patients WHERE user_id = ? OR phone = ? LIMIT 1', [patientUserId, '0799079636']);
        let patientId;
        if (existingPatients.length === 0) {
            const [pRes] = await connection.execute(`INSERT INTO patients (user_id, patient_code, full_name, gender, dob, phone, email)
         VALUES (?, 'BN-2026-0001', 'Phạm Lê Mạnh', 'MALE', '2005-07-02', '0799079636', 'phamlemanh07022005@gmail.com')`, [patientUserId]);
            patientId = pRes.insertId;
        }
        else {
            patientId = existingPatients[0].id;
            await connection.execute('UPDATE patients SET user_id = ? WHERE id = ?', [patientUserId, patientId]);
        }
        // 3.2 LỄ TÂN (RECEPTIONIST, user_id = 2)
        const [receptionUsers] = await connection.execute('SELECT id FROM users WHERE email = ? LIMIT 1', ['thao.reception@smilecare.vn']);
        let receptionUserId;
        if (receptionUsers.length === 0) {
            const [uRes] = await connection.execute(`INSERT INTO users (role_id, email, phone, password_hash, full_name, status, phone_verified_at)
         VALUES (?, 'thao.reception@smilecare.vn', '0902222222', ?, 'Trần Thị Thu Thảo', 'ACTIVE', NOW())`, [roleMap['RECEPTIONIST'], passwordHash]);
            receptionUserId = uRes.insertId;
        }
        else {
            receptionUserId = receptionUsers[0].id;
            await connection.execute('UPDATE users SET password_hash = ?, status = "ACTIVE" WHERE id = ?', [passwordHash, receptionUserId]);
        }
        const [existingStaff] = await connection.execute('SELECT id FROM staff WHERE user_id = ? OR employee_code = ? LIMIT 1', [receptionUserId, 'LT-01']);
        if (existingStaff.length === 0) {
            await connection.execute(`INSERT INTO staff (user_id, employee_code, department, is_active)
         VALUES (?, 'LT-01', 'RECEPTION', 1)`, [receptionUserId]);
        }
        else {
            await connection.execute('UPDATE staff SET user_id = ?, is_active = 1 WHERE id = ?', [receptionUserId, existingStaff[0].id]);
        }
        // 3.3 BÁC SĨ (DENTISTS - Danh sách 4 bác sĩ chuyên khoa chủ chốt)
        const doctors = [
            {
                code: 'BS-01',
                fullName: 'ThS. BS. Nguyễn Hoàng Nam',
                email: 'nam.dentist@smilecare.vn',
                phone: '0903333333',
                specialty: 'Chuyên gia Chỉnh nha & Implant',
                license: 'CCHN-019283-HCM',
                experience: 16,
                room: 'Phòng 201',
            },
            {
                code: 'BS-02',
                fullName: 'BS. CKI. Lê Thị Mai Phương',
                email: 'phuong.dentist@smilecare.vn',
                phone: '0903333334',
                specialty: 'Nha khoa Thẩm mỹ & Phục hình Răng sứ',
                license: 'CCHN-028391-HCM',
                experience: 12,
                room: 'Phòng 202',
            },
            {
                code: 'BS-03',
                fullName: 'ThS. BS. Trần Quốc Dũng',
                email: 'dung.dentist@smilecare.vn',
                phone: '0903333335',
                specialty: 'Tiểu phẫu Răng khôn & Điều trị Nha chu',
                license: 'CCHN-037281-HCM',
                experience: 14,
                room: 'Phòng 103',
            },
            {
                code: 'BS-04',
                fullName: 'BS. Đặng Hồng Phúc',
                email: 'phuc.dentist@smilecare.vn',
                phone: '0903333336',
                specialty: 'Nha khoa Tổng quát & Khám dự phòng',
                license: 'CCHN-046182-HCM',
                experience: 8,
                room: 'Phòng 102',
            },
        ];
        let dentistId = 1;
        for (const doc of doctors) {
            const [docUsers] = await connection.execute('SELECT id FROM users WHERE email = ? LIMIT 1', [doc.email]);
            let docUserId;
            if (docUsers.length === 0) {
                const [uRes] = await connection.execute(`INSERT INTO users (role_id, email, phone, password_hash, full_name, status, phone_verified_at)
           VALUES (?, ?, ?, ?, ?, 'ACTIVE', NOW())`, [roleMap['DENTIST'], doc.email, doc.phone, passwordHash, doc.fullName]);
                docUserId = uRes.insertId;
            }
            else {
                docUserId = docUsers[0].id;
                await connection.execute('UPDATE users SET password_hash = ?, status = "ACTIVE" WHERE id = ?', [passwordHash, docUserId]);
            }
            const [existingDoc] = await connection.execute('SELECT id FROM dentists WHERE user_id = ? OR employee_code = ? LIMIT 1', [docUserId, doc.code]);
            let curDentistId;
            if (existingDoc.length === 0) {
                const [dRes] = await connection.execute(`INSERT INTO dentists (user_id, employee_code, specialty, license_number, experience_years, consultation_fee, room_number, is_active)
           VALUES (?, ?, ?, ?, ?, 200000, ?, 1)`, [docUserId, doc.code, doc.specialty, doc.license, doc.experience, doc.room]);
                curDentistId = dRes.insertId;
            }
            else {
                curDentistId = existingDoc[0].id;
                await connection.execute('UPDATE dentists SET user_id = ?, specialty = ?, room_number = ?, is_active = 1 WHERE id = ?', [docUserId, doc.specialty, doc.room, curDentistId]);
            }
            if (doc.code === 'BS-01') {
                dentistId = curDentistId;
            }
            // Lịch làm việc cho từng bác sĩ (Thứ 2 đến Thứ 7, 08:00 - 17:30)
            for (let day = 1; day <= 6; day++) {
                const [existingSched] = await connection.execute('SELECT id FROM dentist_schedules WHERE dentist_id = ? AND day_of_week = ?', [curDentistId, day]);
                if (existingSched.length === 0) {
                    await connection.execute(`INSERT INTO dentist_schedules (dentist_id, day_of_week, start_time, end_time, slot_duration_minutes, is_active)
             VALUES (?, ?, '08:00:00', '17:30:00', 30, 1)`, [curDentistId, day]);
                }
            }
        }
        // 3.4 QUẢN TRỊ VIÊN (ADMIN, user_id = 4)
        const [adminUsers] = await connection.execute('SELECT id FROM users WHERE email = ? LIMIT 1', ['admin@smilecare.vn']);
        let adminUserId;
        if (adminUsers.length === 0) {
            const [uRes] = await connection.execute(`INSERT INTO users (role_id, email, phone, password_hash, full_name, status, phone_verified_at)
         VALUES (?, 'admin@smilecare.vn', '0904444444', ?, 'Lê Minh Tuấn (Admin)', 'ACTIVE', NOW())`, [roleMap['ADMIN'], passwordHash]);
            adminUserId = uRes.insertId;
        }
        else {
            adminUserId = adminUsers[0].id;
            await connection.execute('UPDATE users SET password_hash = ?, status = "ACTIVE" WHERE id = ?', [passwordHash, adminUserId]);
        }
        const [existingAdminStaff] = await connection.execute('SELECT id FROM staff WHERE user_id = ? OR employee_code = ? LIMIT 1', [adminUserId, 'AD-01']);
        if (existingAdminStaff.length === 0) {
            await connection.execute(`INSERT INTO staff (user_id, employee_code, department, is_active)
         VALUES (?, 'AD-01', 'ADMINISTRATION', 1)`, [adminUserId]);
        }
        else {
            await connection.execute('UPDATE staff SET user_id = ?, is_active = 1 WHERE id = ?', [adminUserId, existingAdminStaff[0].id]);
        }
        // 3.5 TÀI KHOẢN MẪU CHỜ KÍCH HOẠT (Bác sĩ Nguyễn Văn Tiến - BS-05)
        const [pendingDocUsers] = await connection.execute('SELECT id, status FROM users WHERE email = ? LIMIT 1', ['tien.dentist@smilecare.vn']);
        let pendingDocUserId;
        if (pendingDocUsers.length === 0) {
            const [uRes] = await connection.execute(`INSERT INTO users (role_id, email, phone, password_hash, full_name, status, phone_verified_at)
         VALUES (?, 'tien.dentist@smilecare.vn', '0901234505', ?, 'Nguyễn Văn Tiến (Bác sĩ mới)', 'PENDING_ACTIVATION', NOW())`, [roleMap['DENTIST'], passwordHash]);
            pendingDocUserId = uRes.insertId;
        }
        else {
            pendingDocUserId = pendingDocUsers[0].id;
        }
        // Đảm bảo hồ sơ nha sĩ tồn tại
        const [existingPendingDentist] = await connection.execute('SELECT id FROM dentists WHERE user_id = ? OR employee_code = ? LIMIT 1', [pendingDocUserId, 'BS-05']);
        if (existingPendingDentist.length === 0) {
            await connection.execute(`INSERT INTO dentists (user_id, employee_code, specialty, license_number, experience_years, consultation_fee, room_number, is_active)
         VALUES (?, 'BS-05', 'Nha khoa Trẻ em & Phục hình', 'CCHN-039182-HCM', 5, 150000, 'Phòng 105', 1)`, [pendingDocUserId]);
        }
        else {
            await connection.execute('UPDATE dentists SET user_id = ?, is_active = 1 WHERE id = ?', [pendingDocUserId, existingPendingDentist[0].id]);
        }
        // Đảm bảo token kích hoạt mẫu tồn tại
        const [existingTokens] = await connection.execute('SELECT id FROM user_tokens WHERE token = ? LIMIT 1', ['DEMO-ACTIVATE-TOKEN-2026']);
        if (existingTokens.length === 0) {
            await connection.execute(`INSERT INTO user_tokens (user_id, token, type, expires_at)
         VALUES (?, 'DEMO-ACTIVATE-TOKEN-2026', 'ACTIVATION', DATE_ADD(NOW(), INTERVAL 365 DAY))`, [pendingDocUserId]);
        }
        else {
            // Cho phép tái sử dụng token mẫu
            await connection.execute(`UPDATE user_tokens SET used_at = NULL, expires_at = DATE_ADD(NOW(), INTERVAL 365 DAY) WHERE token = 'DEMO-ACTIVATE-TOKEN-2026'`);
        }
        // 4. TẠO LỊCH HẸN MẪU CHO BỆNH NHÂN (Nếu chưa có)
        const [existingApts] = await connection.execute('SELECT id FROM appointments WHERE patient_id = ? LIMIT 1', [patientId]);
        if (existingApts.length === 0) {
            // Lấy id dịch vụ mẫu
            const [services] = await connection.execute('SELECT id FROM services ORDER BY id ASC LIMIT 2');
            const serviceId1 = services[0]?.id || 1;
            const serviceId2 = services[1]?.id || 2;
            // Lịch hẹn 1: Đã xác nhận trong tương lai
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 2);
            const dateStr1 = tomorrow.toISOString().slice(0, 10);
            await connection.execute(`INSERT INTO appointments (
          appointment_code, patient_id, dentist_id, service_id,
          appointment_date, start_time, end_time, status, booked_by, notes
        ) VALUES (?, ?, ?, ?, ?, '09:00:00', '09:30:00', 'CONFIRMED', 'PATIENT', ?)`, [
                `LH-${dateStr1.replace(/-/g, '')}-001`,
                patientId,
                dentistId,
                serviceId1,
                dateStr1,
                'Răng hàm dưới bên trái hơi nhức nhẹ khi uống nước lạnh',
            ]);
            // Lịch hẹn 2: Đã hoàn tất tuần trước
            const lastWeek = new Date();
            lastWeek.setDate(lastWeek.getDate() - 7);
            const dateStr2 = lastWeek.toISOString().slice(0, 10);
            await connection.execute(`INSERT INTO appointments (
          appointment_code, patient_id, dentist_id, service_id,
          appointment_date, start_time, end_time, status, booked_by, notes
        ) VALUES (?, ?, ?, ?, ?, '14:30:00', '15:15:00', 'COMPLETED', 'PATIENT', ?)`, [
                `LH-${dateStr2.replace(/-/g, '')}-002`,
                patientId,
                dentistId,
                serviceId2,
                dateStr2,
                'Lấy cao răng định kỳ',
            ]);
            console.log('[Seed] Đã tạo 2 lịch hẹn mẫu cho bệnh nhân!');
        }
        await connection.commit();
        console.log('[Seed] Khởi tạo dữ liệu mẫu thành công!');
    }
    catch (error) {
        await connection.rollback();
        console.error('[Seed Error] Lỗi khởi tạo dữ liệu:', error);
        throw error;
    }
    finally {
        connection.release();
    }
}
if (require.main === module) {
    runSeeds().then(() => {
        console.log('[Seed] Hoàn tất script seed.');
        process.exit(0);
    }).catch((err) => {
        console.error(err);
        process.exit(1);
    });
}
