"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.clearAllModuleData = clearAllModuleData;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const db_1 = require("../db");
async function clearAllModuleData() {
    const connection = await db_1.pool.getConnection();
    try {
        console.log('[Clear] Đang dọn sạch toàn bộ dữ liệu mẫu (lịch hẹn, bệnh án, hóa đơn, tài khoản thử nghiệm)...');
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
        await connection.query('TRUNCATE TABLE dentist_schedules');
        // 4. Phân hệ A: Hồ sơ bệnh nhân & cảnh báo y tế
        await connection.query('TRUNCATE TABLE medical_alerts');
        await connection.query('TRUNCATE TABLE patients');
        // 5. Xóa toàn bộ bác sĩ (để quản trị viên tự thêm bác sĩ mới)
        await connection.query('TRUNCATE TABLE dentists');
        // 6. Xóa toàn bộ nhân viên lễ tân (chỉ giữ nhân viên Quản trị)
        await connection.query("DELETE FROM staff WHERE department != 'ADMINISTRATION'");
        // 7. Xóa toàn bộ tài khoản người dùng, CHỈ GIỮ LẠI duy nhất 1 tài khoản Quản trị viên (Admin)
        await connection.query("DELETE FROM users WHERE email != 'admin@smilecare.vn'");
        // Kiểm tra và đảm bảo tài khoản Admin luôn sẵn sàng đăng nhập
        const [adminRole] = await connection.execute("SELECT id FROM roles WHERE code = 'ADMIN' LIMIT 1");
        const adminRoleId = adminRole.length > 0 ? adminRole[0].id : 4;
        const passwordHash = await bcryptjs_1.default.hash('123456', 10);
        const [adminUsers] = await connection.execute("SELECT id FROM users WHERE email = 'admin@smilecare.vn' LIMIT 1");
        let adminUserId;
        if (adminUsers.length === 0) {
            const [insRes] = await connection.execute(`INSERT INTO users (role_id, email, phone, password_hash, full_name, status, phone_verified_at)
         VALUES (?, 'admin@smilecare.vn', '0904444444', ?, 'Lê Minh Tuấn (Admin)', 'ACTIVE', NOW())`, [adminRoleId, passwordHash]);
            adminUserId = insRes.insertId;
        }
        else {
            adminUserId = adminUsers[0].id;
            await connection.execute("UPDATE users SET role_id = ?, password_hash = ?, status = 'ACTIVE' WHERE id = ?", [adminRoleId, passwordHash, adminUserId]);
        }
        // Đảm bảo hồ sơ staff của Admin tồn tại
        const [existingStaff] = await connection.execute('SELECT id FROM staff WHERE user_id = ? LIMIT 1', [adminUserId]);
        if (existingStaff.length === 0) {
            await connection.execute(`INSERT INTO staff (user_id, employee_code, department, is_active)
         VALUES (?, 'AD-01', 'ADMINISTRATION', 1)`, [adminUserId]);
        }
        // Reset auto-increment
        await connection.query('ALTER TABLE appointments AUTO_INCREMENT = 1');
        await connection.query('ALTER TABLE queue_entries AUTO_INCREMENT = 1');
        await connection.query('ALTER TABLE encounters AUTO_INCREMENT = 1');
        await connection.query('ALTER TABLE invoices AUTO_INCREMENT = 1');
        await connection.query('ALTER TABLE patients AUTO_INCREMENT = 1');
        await connection.query('ALTER TABLE dentists AUTO_INCREMENT = 1');
        await connection.query('ALTER TABLE user_tokens AUTO_INCREMENT = 1');
        await connection.query('SET FOREIGN_KEY_CHECKS = 1');
        console.log('[Clear] Hoàn tất! Cơ sở dữ liệu đã sạch 100%.');
        console.log('[Clear] Duy nhất tài khoản Admin (admin@smilecare.vn / mật khẩu: 123456) được giữ lại để bạn tự tạo nhân sự.');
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
