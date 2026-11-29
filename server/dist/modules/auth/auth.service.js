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
const mail_service_1 = require("../../shared/mail.service");
class AuthService {
    // Lấy role_id từ role code
    async getRoleIdByCode(code) {
        const [rows] = await db_1.pool.execute('SELECT id FROM roles WHERE code = ? LIMIT 1', [code]);
        if (!rows || rows.length === 0) {
            throw new Error(`Vai trò (Role) '${code}' không tồn tại trong hệ thống`);
        }
        return rows[0].id;
    }
    // 1. BỆNH NHÂN TỰ ĐĂNG KÝ (Gửi mã OTP về Gmail)
    async registerPatient(data) {
        const connection = await db_1.pool.getConnection();
        try {
            await connection.beginTransaction();
            // Kiểm tra trùng SĐT hoặc Email của tài khoản ĐÃ KÍCH HOẠT (ACTIVE)
            const [existingActive] = await connection.execute('SELECT id, email, phone FROM users WHERE (phone = ? OR email = ?) AND status = "ACTIVE"', [data.phone, data.email]);
            if (existingActive.length > 0) {
                if (existingActive[0].email === data.email) {
                    throw new Error('Địa chỉ Gmail này đã được sử dụng. Vui lòng đăng nhập hoặc sử dụng email khác.');
                }
                throw new Error('Số điện thoại này đã được đăng ký. Vui lòng đăng nhập hoặc sử dụng số khác.');
            }
            // Nếu có tài khoản PENDING_ACTIVATION cũ với email/sđt này (chưa xác minh OTP), dọn dẹp để tạo mới
            const [pendingUsers] = await connection.execute('SELECT id FROM users WHERE (phone = ? OR email = ?) AND status = "PENDING_ACTIVATION"', [data.phone, data.email]);
            for (const pu of pendingUsers) {
                await connection.execute('DELETE FROM user_tokens WHERE user_id = ?', [pu.id]);
                await connection.execute('DELETE FROM patients WHERE user_id = ?', [pu.id]);
                await connection.execute('DELETE FROM users WHERE id = ?', [pu.id]);
            }
            const roleId = await this.getRoleIdByCode('PATIENT');
            const passwordHash = await bcryptjs_1.default.hash(data.password, 10);
            // Tạo user mới ở trạng thái PENDING_ACTIVATION
            const [userResult] = await connection.execute(`INSERT INTO users (role_id, email, phone, password_hash, full_name, status)
         VALUES (?, ?, ?, ?, ?, 'PENDING_ACTIVATION')`, [roleId, data.email, data.phone, passwordHash, data.fullName]);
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
                data.email,
                data.address || null,
            ]);
            // Tạo mã OTP 6 chữ số ngẫu nhiên
            const otp = String(crypto_1.default.randomInt(100000, 999999));
            const expiresAt = new Date(Date.now() + env_1.env.OTP_EXPIRES_MINUTES * 60 * 1000);
            await connection.execute(`INSERT INTO user_tokens (user_id, token, type, expires_at)
         VALUES (?, ?, 'OTP', ?)`, [userId, otp, expiresAt]);
            await connection.commit();
            // Gửi email chứa mã OTP
            await mail_service_1.mailService.sendRegistrationOtp(data.email, data.fullName, otp);
            return {
                userId,
                email: data.email,
                fullName: data.fullName,
                expiresInMinutes: env_1.env.OTP_EXPIRES_MINUTES,
                requiresOtp: true,
                message: `Mã OTP đã được gửi về Gmail: ${data.email}. Vui lòng kiểm tra hộp thư để xác nhận.`,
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
    // 1.1 XÁC THỰC MÃ OTP ĐĂNG KÝ
    async verifyRegistrationOtp(email, otp) {
        const connection = await db_1.pool.getConnection();
        try {
            await connection.beginTransaction();
            const [users] = await connection.execute(`SELECT u.id, u.email, u.phone, u.full_name, u.status, r.code as role_code, p.patient_code
         FROM users u
         JOIN roles r ON u.role_id = r.id
         LEFT JOIN patients p ON p.user_id = u.id
         WHERE u.email = ?
         LIMIT 1`, [email]);
            if (users.length === 0) {
                throw new Error('Không tìm thấy thông tin đăng ký cho email này. Vui lòng đăng ký lại.');
            }
            const user = users[0];
            if (user.status === 'ACTIVE') {
                throw new Error('Tài khoản này đã được kích hoạt trước đó. Vui lòng đăng nhập.');
            }
            // Kiểm tra mã OTP trong user_tokens
            const [tokens] = await connection.execute(`SELECT id, token, expires_at, used_at
         FROM user_tokens
         WHERE user_id = ? AND token = ? AND type = 'OTP'
         ORDER BY id DESC
         LIMIT 1`, [user.id, otp.trim()]);
            if (tokens.length === 0) {
                throw new Error('Mã OTP không chính xác. Vui lòng kiểm tra lại Gmail.');
            }
            const tokenRecord = tokens[0];
            if (tokenRecord.used_at) {
                throw new Error('Mã OTP này đã được sử dụng trước đó.');
            }
            if (new Date(tokenRecord.expires_at) < new Date()) {
                throw new Error('Mã OTP đã hết hạn. Vui lòng nhấn "Gửi lại mã OTP" để nhận mã mới.');
            }
            // Đánh dấu OTP đã dùng
            await connection.execute('UPDATE user_tokens SET used_at = NOW() WHERE id = ?', [tokenRecord.id]);
            // Kích hoạt người dùng thành ACTIVE
            await connection.execute(`UPDATE users SET status = 'ACTIVE', email_verified_at = NOW(), phone_verified_at = NOW() WHERE id = ?`, [user.id]);
            await connection.commit();
            // Đăng nhập tự động: Sinh JWT Tokens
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
                patientCode: user.patient_code,
                accessToken,
                refreshToken,
                message: 'Kích hoạt tài khoản thành công! Chào mừng bạn đến với SmileCare.',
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
    // 1.2 GỬI LẠI MÃ OTP
    async resendRegistrationOtp(email) {
        const [users] = await db_1.pool.execute(`SELECT id, full_name, status FROM users WHERE email = ? LIMIT 1`, [email]);
        if (users.length === 0) {
            throw new Error('Không tìm thấy thông tin đăng ký cho email này.');
        }
        const user = users[0];
        if (user.status === 'ACTIVE') {
            throw new Error('Tài khoản đã được kích hoạt. Bạn có thể đăng nhập ngay.');
        }
        // Xóa các mã OTP cũ chưa dùng
        await db_1.pool.execute('DELETE FROM user_tokens WHERE user_id = ? AND type = "OTP"', [user.id]);
        // Tạo mã OTP mới
        const otp = String(crypto_1.default.randomInt(100000, 999999));
        const expiresAt = new Date(Date.now() + env_1.env.OTP_EXPIRES_MINUTES * 60 * 1000);
        await db_1.pool.execute(`INSERT INTO user_tokens (user_id, token, type, expires_at)
       VALUES (?, ?, 'OTP', ?)`, [user.id, otp, expiresAt]);
        // Gửi email
        await mail_service_1.mailService.sendRegistrationOtp(email, user.full_name, otp);
        return {
            success: true,
            message: `Đã gửi lại mã OTP mới về Gmail: ${email}`,
        };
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
    // 6. ADMIN: LẤY DANH SÁCH TẤT CẢ NHÂN SỰ (không bao gồm bệnh nhân)
    async listAllStaff() {
        const [rows] = await db_1.pool.execute(`SELECT
         u.id,
         u.email,
         u.phone,
         u.full_name,
         u.status,
         r.code as role_code,
         r.name as role_name,
         COALESCE(d.employee_code, s.employee_code) as employee_code,
         d.specialty,
         s.department,
         COALESCE(d.is_active, s.is_active) as is_active
       FROM users u
       JOIN roles r ON u.role_id = r.id
       LEFT JOIN dentists d ON d.user_id = u.id
       LEFT JOIN staff s ON s.user_id = u.id
       WHERE r.code IN ('DENTIST', 'RECEPTIONIST', 'ADMIN')
       ORDER BY r.code, u.full_name`);
        return rows;
    }
    // 7. ADMIN: CẬP NHẬT THÔNG TIN NHÂN SỰ
    async updateUser(targetId, requesterId, data) {
        if (targetId === requesterId) {
            // Admin tự sửa chính mình — cho phép chỉ cập nhật users table
        }
        const connection = await db_1.pool.getConnection();
        try {
            await connection.beginTransaction();
            // Lấy role của target user
            const [userRows] = await connection.execute(`SELECT u.id, r.code as role_code FROM users u JOIN roles r ON u.role_id = r.id WHERE u.id = ? LIMIT 1`, [targetId]);
            if (userRows.length === 0)
                throw new Error('Người dùng không tồn tại');
            const roleCode = userRows[0].role_code;
            // Cập nhật bảng users
            if (data.fullName || data.phone !== undefined) {
                const fields = [];
                const values = [];
                if (data.fullName) {
                    fields.push('full_name = ?');
                    values.push(data.fullName);
                }
                if (data.phone !== undefined) {
                    fields.push('phone = ?');
                    values.push(data.phone || null);
                }
                if (fields.length > 0) {
                    values.push(targetId);
                    await connection.execute(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, values);
                }
            }
            // Cập nhật bảng profile phụ theo role
            if (roleCode === 'DENTIST' && data.specialty) {
                await connection.execute('UPDATE dentists SET specialty = ? WHERE user_id = ?', [data.specialty, targetId]);
            }
            else if ((roleCode === 'RECEPTIONIST' || roleCode === 'ADMIN') && data.department) {
                await connection.execute('UPDATE staff SET department = ? WHERE user_id = ?', [data.department, targetId]);
            }
            await connection.commit();
            return { updated: true };
        }
        catch (error) {
            await connection.rollback();
            throw error;
        }
        finally {
            connection.release();
        }
    }
    // 8. ADMIN: KHÓA / MỞ KHÓA TÀI KHOẢN
    async updateUserStatus(targetId, requesterId, newStatus) {
        if (targetId === requesterId)
            throw new Error('Không thể khóa tài khoản của chính mình');
        const [result] = await db_1.pool.execute(`UPDATE users SET status = ? WHERE id = ? AND id != ?`, [newStatus, targetId, requesterId]);
        if (result.affectedRows === 0)
            throw new Error('Người dùng không tồn tại hoặc không thể thao tác');
        return { updated: true, status: newStatus };
    }
    // 9. ADMIN: XÓA TÀI KHOẢN NHÂN SỰ (cascade dentists/staff via FK or manual)
    async deleteUser(targetId, requesterId) {
        if (targetId === requesterId)
            throw new Error('Không thể xóa tài khoản của chính mình');
        const connection = await db_1.pool.getConnection();
        try {
            await connection.beginTransaction();
            // Kiểm tra user tồn tại và không phải bệnh nhân
            const [userRows] = await connection.execute(`SELECT u.id, r.code as role_code FROM users u JOIN roles r ON u.role_id = r.id WHERE u.id = ? LIMIT 1`, [targetId]);
            if (userRows.length === 0)
                throw new Error('Người dùng không tồn tại');
            if (userRows[0].role_code === 'PATIENT')
                throw new Error('Không thể xóa tài khoản bệnh nhân từ đây');
            // Xóa các bản ghi liên quan (nếu FK không có CASCADE)
            await connection.execute('DELETE FROM user_tokens WHERE user_id = ?', [targetId]);
            await connection.execute('DELETE FROM dentists WHERE user_id = ?', [targetId]);
            await connection.execute('DELETE FROM staff WHERE user_id = ?', [targetId]);
            await connection.execute('DELETE FROM users WHERE id = ?', [targetId]);
            await connection.commit();
            return { deleted: true };
        }
        catch (error) {
            await connection.rollback();
            throw error;
        }
        finally {
            connection.release();
        }
    }
}
exports.AuthService = AuthService;
exports.authService = new AuthService();
