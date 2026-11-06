"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.clearAllModuleData = clearAllModuleData;
const db_1 = require("../db");
async function clearAllModuleData() {
    const connection = await db_1.pool.getConnection();
    try {
        console.log('[Clear] Đang dọn sạch toàn bộ dữ liệu nghiệp vụ của 4 phân hệ...');
        await connection.query('SET FOREIGN_KEY_CHECKS = 0');
        // 1. Phân hệ B & C: Hàng chờ, Lịch hẹn, Nhật ký trạng thái
        await connection.query('TRUNCATE TABLE appointment_status_logs');
        await connection.query('TRUNCATE TABLE queue_entries');
        await connection.query('TRUNCATE TABLE appointments');
        // 2. Phân hệ C: Phiên khám lâm sàng, Phác đồ điều trị, Sơ đồ răng, Đơn thuốc
        await connection.query('TRUNCATE TABLE treatments');
        await connection.query('TRUNCATE TABLE odontograms');
        await connection.query('TRUNCATE TABLE prescriptions');
        await connection.query('TRUNCATE TABLE encounters');
        // 3. Phân hệ D: Hóa đơn, Chi tiết hóa đơn, Thanh toán, Nhật ký kiểm toán, Tokens
        await connection.query('TRUNCATE TABLE payments');
        await connection.query('TRUNCATE TABLE invoice_items');
        await connection.query('TRUNCATE TABLE invoices');
        await connection.query('TRUNCATE TABLE user_tokens');
        await connection.query('TRUNCATE TABLE audit_logs');
        await connection.query('TRUNCATE TABLE dentist_time_offs');
        // 4. Phân hệ A: Hồ sơ bệnh nhân & cảnh báo y tế
        await connection.query('TRUNCATE TABLE medical_alerts');
        // Xóa hồ sơ bệnh nhân phát sinh thêm, chỉ giữ lại bệnh nhân nền tảng mẫu (BN-2026-0001)
        await connection.query(`
      DELETE FROM patients 
      WHERE patient_code != 'BN-2026-0001'
    `);
        // 5. Giữ lại 4 tài khoản người dùng nền tảng cho 4 phân hệ (Bệnh nhân, Lễ tân, Bác sĩ, Quản trị)
        await connection.query(`
      DELETE FROM users 
      WHERE email NOT IN (
        'phamlemanh07022005@gmail.com',
        'thao.reception@smilecare.vn',
        'nam.dentist@smilecare.vn',
        'admin@smilecare.vn'
      ) AND phone NOT IN ('0799079636')
    `);
        // Dọn dẹp bác sĩ và nhân viên không thuộc danh sách cố định để tránh lỗi trùng lặp khi seed
        await connection.query(`
      DELETE FROM dentists 
      WHERE employee_code NOT IN ('BS-01')
    `);
        await connection.query(`
      DELETE FROM staff 
      WHERE employee_code NOT IN ('LT-01', 'AD-01')
    `);
        // Reset auto-increment
        await connection.query('ALTER TABLE appointments AUTO_INCREMENT = 1');
        await connection.query('ALTER TABLE queue_entries AUTO_INCREMENT = 1');
        await connection.query('ALTER TABLE encounters AUTO_INCREMENT = 1');
        await connection.query('ALTER TABLE invoices AUTO_INCREMENT = 1');
        await connection.query('ALTER TABLE patients AUTO_INCREMENT = 1');
        await connection.query('SET FOREIGN_KEY_CHECKS = 1');
        console.log('[Clear] Hoàn tất! Toàn bộ lịch hẹn, hàng chờ, bệnh án, hóa đơn và bệnh nhân đã được xóa sạch.');
        console.log('[Clear] Hệ thống sẵn sàng để bạn tự đăng ký, đặt lịch và chạy thử nghiệm từ đầu.');
    }
    catch (error) {
        await connection.query('SET FOREIGN_KEY_CHECKS = 1');
        console.error('[Clear Error] Lỗi khi dọn dẹp dữ liệu:', error);
        throw error;
    }
    finally {
        connection.release();
    }
}
if (require.main === module) {
    clearAllModuleData().then(() => {
        process.exit(0);
    }).catch((err) => {
        console.error(err);
        process.exit(1);
    });
}
