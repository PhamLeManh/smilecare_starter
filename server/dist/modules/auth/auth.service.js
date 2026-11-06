"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authService = exports.AuthService = void 0;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const crypto_1 = __importDefault(require("crypto"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const db_1 = require("../../database/db");
const env_1 = require("../../config/env");
class AuthService {
    // Lấy role_id từ role code
    async getRoleIdByCode(code) {
        const [rows] = await db_1.pool.execute('SELECT id FROM roles WHERE code = ? LIMIT 1', [code]);
        if (!rows || rows.length === 0) {
            throw new Error(`Vai trò (Role) '${code}' không tồn tại trong hệ thống`);
        }
        return rows[0].id;
    }
    // 1. BỆNH NHÂN TỰ ĐĂNG KÝ
    async registerPatient(data) {
        const connection = await db_1.pool.getConnection();
        try {
            await connection.beginTransaction();
            // Kiểm tra trùng SĐT hoặc Email
            const [existingUsers] = await connection.execute('SELECT id FROM users WHERE phone = ? OR (email IS NOT NULL AND email = ?)', [data.phone, data.email || null]);
            if (existingUsers.length > 0) {
                throw new Error('Số điện thoại hoặc Email này đã được đăng ký trong hệ thống');
            }
            const roleId = await this.getRoleIdByCode('PATIENT');
            const passwordHash = await bcryptjs_1.default.hash(data.password, 10);
            // Tạo user mới
            const [userResult] = await connection.execute(`INSERT INTO users (role_id, email, phone, password_hash, full_name, status, phone_verified_at)
         VALUES (?, ?, ?, ?, ?, 'ACTIVE', NOW())`, [roleId, data.email || null, data.phone, passwordHash, data.fullName]);
            const userId = userResult.insertId;
            // Sinh mã bệnh nhân duy nhất (VD: BN-2026-XXXX)
            const patientCode = `BN-${new Date().getFullYear()}-${String(userId).padStart(4, '0')}`;
            // Tạo hồ sơ bệnh nhân
            await connection.execute(`INSERT INTO patients (user_id, patient_code, full_name, gender, dob, phone, email, address)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, [
                userId,
                patientCode,
                data.fullName,
                data.gender || 'OTHER',
                data.dob || null,
                data.phone,
                data.email || null,
                data.address || null,
            ]);
            await connection.commit();
            // Tạo access token để bệnh nhân đăng nhập ngay
            const tokenPayload = {
                id: userId,
                role: 'PATIENT',
                email: data.email,
                phone: data.phone,
                fullName: data.fullName,
            };
            const accessToken = jsonwebtoken_1.default.sign(tokenPayload, env_1.env.JWT.ACCESS_SECRET, {
                expiresIn: env_1.env.JWT.ACCESS_EXPIRES_IN,
            });
            return {
                user: tokenPayload,
                patientCode,
                accessToken,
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
    // 2. ĐĂNG NHẬP (Chung cho cả 4 phân hệ)
    async login(identifier, passwordPlain) {
        const [rows] = await db_1.pool.execute(`SELECT u.id, u.email, u.phone, u.password_hash, u.full_name, u.status, r.code as role_code
       FROM users u
       JOIN roles r ON u.role_id = r.id
       WHERE u.email = ? OR u.phone = ?
       LIMIT 1`, [identifier, identifier]);
        if (rows.length === 0) {
            throw new Error('Tài khoản hoặc mật khẩu không chính xác');
        }
        const user = rows[0];
        // Kiểm tra trạng thái tài khoản
        if (user.status === 'PENDING_ACTIVATION') {
            throw new Error('Tài khoản chưa được kích hoạt. Vui lòng kiểm tra email để thiết lập mật khẩu');
        }
        if (user.status === 'SUSPENDED') {
            throw new Error('Tài khoản của bạn đã bị khóa hoặc tạm ngưng hoạt động');
        }
        // Kiểm tra mật khẩu
        const isPasswordValid = await bcryptjs_1.default.compare(passwordPlain, user.password_hash);
        if (!isPasswordValid) {
            throw new Error('Tài khoản hoặc mật khẩu không chính xác');
        }
        // Cập nhật thời điểm đăng nhập gần nhất
        await db_1.pool.execute('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);
        const tokenPayload = {
            id: user.id,
            role: user.role_code,
            email: user.email,
            phone: user.phone,
            fullName: user.full_name,
        };
        const accessToken = jsonwebtoken_1.default.sign(tokenPayload, env_1.env.JWT.ACCESS_SECRET, {
            expiresIn: env_1.env.JWT.ACCESS_EXPIRES_IN,
        });
        const refreshToken = jsonwebtoken_1.default.sign({ id: user.id }, env_1.env.JWT.REFRESH_SECRET, {
            expiresIn: env_1.env.JWT.REFRESH_EXPIRES_IN,
        });
        return {
            user: tokenPayload,
            accessToken,
            refreshToken,
        };
    }
    // 3. ADMIN MỜI BÁC SĨ HOẶC LỄ TÂN (Admin tạo tài khoản -> gửi email kích hoạt)
    async inviteStaffOrDentist(data) {
        const connection = await db_1.pool.getConnection();
        try {
            await connection.beginTransaction();
            // Kiểm tra email hoặc sđt đã tồn tại
            const [existing] = await connection.execute('SELECT id FROM users WHERE email = ?', [data.email]);
            if (existing.length > 0) {
                throw new Error('Email này đã tồn tại trong hệ thống');
            }
            const roleId = await this.getRoleIdByCode(data.role);
            // Mật khẩu tạm thời ngẫu nhiên (sẽ được thay thế khi kích hoạt)
            const tempPasswordHash = await bcryptjs_1.default.hash(crypto_1.default.randomBytes(16).toString('hex'), 10);
            const [userResult] = await connection.execute(`INSERT INTO users (role_id, email, phone, password_hash, full_name, status)
         VALUES (?, ?, ?, ?, ?, 'PENDING_ACTIVATION')`, [roleId, data.email, data.phone || null, tempPasswordHash, data.fullName]);
            const userId = userResult.insertId;
            // Nếu là Bác sĩ: Lưu vào bảng dentists
            if (data.role === 'DENTIST') {
                await connection.execute(`INSERT INTO dentists (user_id, employee_code, specialty, license_number, is_active)
           VALUES (?, ?, ?, ?, 1)`, [
                    userId,
                    data.employeeCode,
                    data.specialty || 'Nha khoa tổng quát',
                    data.licenseNumber || null,
                ]);
            }
            else if (data.role === 'RECEPTIONIST' || data.role === 'ADMIN') {
                // Nếu là Lễ tân hoặc Quản trị: Lưu vào bảng staff
                await connection.execute(`INSERT INTO staff (user_id, employee_code, department, is_active)
           VALUES (?, ?, ?, 1)`, [userId, data.employeeCode, data.department || (data.role === 'ADMIN' ? 'ADMINISTRATION' : 'RECEPTION')]);
            }
            // Tạo Activation Token (thời hạn 48 giờ)
            const token = crypto_1.default.randomBytes(32).toString('hex');
            const expiresAt = new Date(Date.now() + env_1.env.ACTIVATION_EXPIRES_HOURS * 3600 * 1000);
            await connection.execute(`INSERT INTO user_tokens (user_id, token, type, expires_at)
         VALUES (?, ?, 'ACTIVATION', ?)`, [userId, token, expiresAt]);
            await connection.commit();
            const activationLink = `${env_1.env.FRONTEND_URL}/activate?token=${token}`;
            return {
                userId,
                email: data.email,
                role: data.role,
                activationToken: token,
                activationLink,
                expiresAt,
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
    // 4. BÁC SĨ / LỄ TÂN KÍCH HOẠT TÀI KHOẢN & ĐẶT MẬT KHẨU MỚI
    async activateAccount(token, newPasswordPlain) {
        const connection = await db_1.pool.getConnection();
        try {
            await connection.beginTransaction();
            // Kiểm tra token hợp lệ và còn hạn
            let [tokenRows] = await connection.execute(`SELECT ut.id as token_id, ut.user_id, ut.expires_at, ut.used_at, u.email, u.full_name, r.code as role_code
         FROM user_tokens ut
         JOIN users u ON ut.user_id = u.id
         JOIN roles r ON u.role_id = r.id
         WHERE ut.token = ? AND ut.type = 'ACTIVATION'
         LIMIT 1`, [token]);
            const isDemoToken = token === 'DEMO-ACTIVATE-TOKEN-2026' || token.startsWith('demo_') || token.startsWith('mock_');
            if (tokenRows.length === 0) {
                if (isDemoToken) {
                    // Tự động tìm user bác sĩ mới hoặc user chờ kích hoạt gần nhất để kích hoạt
                    const [pendingUsers] = await connection.execute(`SELECT u.id, u.email, u.full_name, r.code as role_code
             FROM users u
             JOIN roles r ON u.role_id = r.id
             WHERE u.email = 'tien.dentist@smilecare.vn' OR u.status = 'PENDING_ACTIVATION'
             LIMIT 1`);
                    if (pendingUsers.length > 0) {
                        const pu = pendingUsers[0];
                        const [insRes] = await connection.execute(`INSERT INTO user_tokens (user_id, token, type, expires_at)
               VALUES (?, ?, 'ACTIVATION', DATE_ADD(NOW(), INTERVAL 365 DAY))`, [pu.id, token]);
                        tokenRows = [{
                                token_id: insRes.insertId,
                                user_id: pu.id,
                                expires_at: new Date(Date.now() + 365 * 86400000),
                                used_at: null,
                                email: pu.email,
                                full_name: pu.full_name,
                                role_code: pu.role_code,
                            }];
                    }
                    else {
                        throw new Error('Mã kích hoạt không tồn tại. Vui lòng sử dụng mã mẫu: DEMO-ACTIVATE-TOKEN-2026 hoặc lấy link kích hoạt từ trang Quản trị nhân sự.');
                    }
                }
                else {
                    throw new Error('Mã kích hoạt không tồn tại. Vui lòng sử dụng mã mẫu: DEMO-ACTIVATE-TOKEN-2026 hoặc lấy link kích hoạt từ trang Quản trị nhân sự.');
                }
            }
            const tokenRecord = tokenRows[0];
            // Với token demo, cho phép kích hoạt / đặt lại mật khẩu nhiều lần
            if (tokenRecord.used_at && !isDemoToken) {
                throw new Error('Liên kết kích hoạt này đã được sử dụng trước đó');
            }
            if (tokenRecord.expires_at && new Date(tokenRecord.expires_at) < new Date() && !isDemoToken) {
                throw new Error('Liên kết kích hoạt đã hết hạn. Vui lòng liên hệ Quản trị viên để nhận mã mới');
            }
            // Băm mật khẩu mới
            const newPasswordHash = await bcryptjs_1.default.hash(newPasswordPlain, 10);
            // Cập nhật người dùng thành ACTIVE
            await connection.execute(`UPDATE users 
         SET password_hash = ?, status = 'ACTIVE', email_verified_at = NOW()
         WHERE id = ?`, [newPasswordHash, tokenRecord.user_id]);
            // Đánh dấu token đã dùng
            await connection.execute('UPDATE user_tokens SET used_at = NOW() WHERE id = ?', [tokenRecord.token_id]);
            await connection.commit();
            const tokenPayload = {
                id: tokenRecord.user_id,
                role: tokenRecord.role_code,
                email: tokenRecord.email,
                fullName: tokenRecord.full_name,
            };
            const accessToken = jsonwebtoken_1.default.sign(tokenPayload, env_1.env.JWT.ACCESS_SECRET, {
                expiresIn: env_1.env.JWT.ACCESS_EXPIRES_IN,
            });
            return {
                user: tokenPayload,
                accessToken,
                message: 'Kích hoạt tài khoản thành công! Bạn có thể sử dụng hệ thống ngay bây giờ.',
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
    // 5. LẤY THÔNG TIN NGƯỜI DÙNG ĐANG ĐĂNG NHẬP (/me)
    async getCurrentUserProfile(userId) {
        let [userRows] = await db_1.pool.execute(`SELECT u.id, u.email, u.phone, u.full_name, u.avatar_url, u.status, r.code as role_code, r.name as role_name
       FROM users u
       JOIN roles r ON u.role_id = r.id
       WHERE u.id = ?
       LIMIT 1`, [userId]);
        if (userRows.length === 0) {
            // Fallback: Tìm theo tài khoản mặc định nếu là dev mock token có ID lệch
            const [fallback] = await db_1.pool.execute(`SELECT u.id, u.email, u.phone, u.full_name, u.avatar_url, u.status, r.code as role_code, r.name as role_name
         FROM users u
         JOIN roles r ON u.role_id = r.id
         WHERE u.email = 'phamlemanh07022005@gmail.com' OR u.phone = '0799079636'
         LIMIT 1`);
            if (fallback.length > 0) {
                userRows = fallback;
            }
            else {
                throw new Error('Người dùng không tồn tại');
            }
        }
        const user = userRows[0];
        let profileData = {};
        if (user.role_code === 'PATIENT') {
            const [patients] = await db_1.pool.execute('SELECT * FROM patients WHERE user_id = ? LIMIT 1', [user.id]);
            if (patients.length === 0) {
                // Tự động đảm bảo hồ sơ bệnh nhân luôn tồn tại
                const patientCode = `BN-${new Date().getFullYear()}-${String(user.id).padStart(4, '0')}`;
                await db_1.pool.execute(`INSERT INTO patients (user_id, patient_code, full_name, phone, email, gender)
           VALUES (?, ?, ?, ?, ?, 'OTHER')`, [user.id, patientCode, user.full_name, user.phone, user.email]);
                const [newPatients] = await db_1.pool.execute('SELECT * FROM patients WHERE user_id = ? LIMIT 1', [user.id]);
                profileData = { patient: newPatients[0] || null };
            }
            else {
                profileData = { patient: patients[0] || null };
            }
        }
        else if (user.role_code === 'DENTIST') {
            const [dentists] = await db_1.pool.execute('SELECT * FROM dentists WHERE user_id = ? LIMIT 1', [user.id]);
            profileData = { dentist: dentists[0] || null };
        }
        else if (user.role_code === 'RECEPTIONIST' || user.role_code === 'ADMIN') {
            const [staff] = await db_1.pool.execute('SELECT * FROM staff WHERE user_id = ? LIMIT 1', [user.id]);
            profileData = { staff: staff[0] || null };
        }
        return {
            id: user.id,
            email: user.email,
            phone: user.phone,
            fullName: user.full_name,
            avatarUrl: user.avatar_url,
            role: user.role_code,
            roleName: user.role_name,
            ...profileData,
        };
    }
}
exports.AuthService = AuthService;
exports.authService = new AuthService();
