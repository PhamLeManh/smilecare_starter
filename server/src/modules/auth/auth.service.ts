import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import jwt from 'jsonwebtoken';
import { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { pool } from '../../database/db';
import { env } from '../../config/env';
import { AuthUser, UserRole } from '../../shared/types';
import { mailService } from '../../shared/mail.service';

export class AuthService {
  private signAuthTokens(tokenPayload: AuthUser) {
    const accessToken = jwt.sign(tokenPayload, env.JWT.ACCESS_SECRET, {
      algorithm: 'HS256',
      expiresIn: env.JWT.ACCESS_EXPIRES_IN as any,
    });

    const refreshToken = jwt.sign({ id: tokenPayload.id }, env.JWT.REFRESH_SECRET, {
      algorithm: 'HS256',
      expiresIn: env.JWT.REFRESH_EXPIRES_IN as any,
    });

    return { accessToken, refreshToken };
  }

  // Lấy role_id từ role code
  private async getRoleIdByCode(code: string): Promise<number> {
    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT id FROM roles WHERE code = ? LIMIT 1',
      [code]
    );
    if (!rows || rows.length === 0) {
      throw new Error(`Vai trò (Role) '${code}' không tồn tại trong hệ thống`);
    }
    return rows[0].id;
  }

  // 1. BỆNH NHÂN TỰ ĐĂNG KÝ (Gửi mã OTP về Gmail)
  async registerPatient(data: {
    fullName: string;
    phone: string;
    email: string;
    password: string;
    gender?: string;
    dob?: string;
    address?: string;
  }) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      // Kiểm tra trùng SĐT hoặc Email của tài khoản ĐÃ KÍCH HOẠT hoặc ĐANG BỊ KHÓA
      const [existingActive] = await connection.execute<RowDataPacket[]>(
        `SELECT id, email, phone, status FROM users WHERE (phone = ? OR email = ?) AND status IN ('ACTIVE', 'SUSPENDED')`,
        [data.phone, data.email]
      );

      if (existingActive.length > 0) {
        if (existingActive[0].status === 'SUSPENDED') {
          throw new Error('Tài khoản liên kết với Email hoặc SĐT này đã bị khóa. Vui lòng liên hệ quản trị viên.');
        }
        if (existingActive[0].email === data.email) {
          throw new Error('Địa chỉ Gmail này đã được sử dụng. Vui lòng đăng nhập hoặc sử dụng email khác.');
        }
        throw new Error('Số điện thoại này đã được đăng ký. Vui lòng đăng nhập hoặc sử dụng số khác.');
      }

      // Nếu có tài khoản PENDING_ACTIVATION cũ với email/sđt này (chưa xác minh OTP), dọn dẹp để tạo mới
      const [pendingUsers] = await connection.execute<RowDataPacket[]>(
        `SELECT id FROM users WHERE (phone = ? OR email = ?) AND status = 'PENDING_ACTIVATION'`,
        [data.phone, data.email]
      );
      for (const pu of pendingUsers) {
        await connection.execute('DELETE FROM user_tokens WHERE user_id = ?', [pu.id]);
        await connection.execute('DELETE FROM patients WHERE user_id = ?', [pu.id]);
        await connection.execute('DELETE FROM users WHERE id = ?', [pu.id]);
      }

      const roleId = await this.getRoleIdByCode('PATIENT');
      const passwordHash = await bcrypt.hash(data.password, 10);

      // Tạo user mới ở trạng thái PENDING_ACTIVATION
      const [userResult] = await connection.execute<ResultSetHeader>(
        `INSERT INTO users (role_id, email, phone, password_hash, full_name, status)
         VALUES (?, ?, ?, ?, ?, 'PENDING_ACTIVATION')`,
        [roleId, data.email, data.phone, passwordHash, data.fullName]
      );
      const userId = userResult.insertId;

      // Sinh mã bệnh nhân duy nhất (VD: BN-2026-XXXX)
      const patientCode = `BN-${new Date().getFullYear()}-${String(userId).padStart(4, '0')}`;

      // Tạo hoặc liên kết hồ sơ bệnh nhân (tránh lỗi trùng SĐT nếu trước đó là khách vãng lai)
      const [existingPhonePatient] = await connection.execute<RowDataPacket[]>(
        'SELECT id, user_id FROM patients WHERE phone = ? LIMIT 1',
        [data.phone]
      );

      if (existingPhonePatient.length > 0) {
        const ep = existingPhonePatient[0];
        if (ep.user_id && Number(ep.user_id) !== Number(userId)) {
          throw new Error('Số điện thoại này đã liên kết với một hồ sơ bệnh nhân khác.');
        }
        await connection.execute(
          `UPDATE patients
           SET user_id = ?, full_name = ?, gender = ?, dob = COALESCE(?, dob),
               email = COALESCE(?, email), address = COALESCE(?, address), updated_at = NOW()
           WHERE id = ?`,
          [
            userId,
            data.fullName,
            data.gender || 'OTHER',
            data.dob || null,
            data.email,
            data.address || null,
            ep.id,
          ]
        );
      } else {
        await connection.execute(
          `INSERT INTO patients (user_id, patient_code, full_name, gender, dob, phone, email, address)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            userId,
            patientCode,
            data.fullName,
            data.gender || 'OTHER',
            data.dob || null,
            data.phone,
            data.email,
            data.address || null,
          ]
        );
      }

      // Tạo mã OTP 6 chữ số ngẫu nhiên (dùng NOW() phía DB để tránh lệch múi giờ UTC vs +07:00)
      const otp = String(crypto.randomInt(100000, 999999));

      await connection.execute(
        `INSERT INTO user_tokens (user_id, token, type, expires_at)
         VALUES (?, ?, 'OTP', DATE_ADD(NOW(), INTERVAL ? MINUTE))`,
        [userId, otp, env.OTP_EXPIRES_MINUTES]
      );

      await connection.commit();

      // Gửi email chứa mã OTP
      const mailResult = await mailService.sendRegistrationOtp(data.email, data.fullName, otp);
      if (!mailResult.sent && (mailResult.mode === 'failed' || (mailResult.mode === 'console' && env.NODE_ENV === 'production'))) {
        const err: any = new Error(
          `Không thể gửi mã OTP tới Gmail ${data.email} (${mailResult.errorMessage || 'chưa cấu hình kênh gửi email'}). Trên Render Free, hãy cấu hình BREVO_API_KEY hoặc RESEND_API_KEY (HTTPS 443) vì Render chặn cổng SMTP 465/587.`
        );
        err.statusCode = 503;
        throw err;
      }

      return {
        userId,
        email: data.email,
        fullName: data.fullName,
        expiresInMinutes: env.OTP_EXPIRES_MINUTES,
        requiresOtp: true,
        emailMode: mailResult.mode,
        message: `Mã OTP đã được gửi về Gmail: ${data.email}. Vui lòng kiểm tra hộp thư để xác nhận.`,
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  // 1.1 XÁC THỰC MÃ OTP ĐĂNG KÝ
  async verifyRegistrationOtp(email: string, otp: string) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [users] = await connection.execute<RowDataPacket[]>(
        `SELECT u.id, u.email, u.phone, u.full_name, u.status, r.code as role_code, p.patient_code
         FROM users u
         JOIN roles r ON u.role_id = r.id
         LEFT JOIN patients p ON p.user_id = u.id
         WHERE u.email = ?
         LIMIT 1`,
        [email]
      );

      if (users.length === 0) {
        throw new Error('Không tìm thấy thông tin đăng ký cho email này. Vui lòng đăng ký lại.');
      }

      const user = users[0];
      if (user.status === 'ACTIVE') {
        throw new Error('Tài khoản này đã được kích hoạt trước đó. Vui lòng đăng nhập.');
      }

      // Kiểm tra mã OTP trong user_tokens (so sánh hạn trực tiếp bằng NOW() của DB)
      const [tokens] = await connection.execute<RowDataPacket[]>(
        `SELECT id, token, expires_at, used_at,
                CASE WHEN expires_at < NOW() THEN 1 ELSE 0 END AS is_expired
         FROM user_tokens
         WHERE user_id = ? AND token = ? AND type = 'OTP'
         ORDER BY id DESC
         LIMIT 1`,
        [user.id, otp.trim()]
      );

      if (tokens.length === 0) {
        throw new Error('Mã OTP không chính xác. Vui lòng kiểm tra lại Gmail.');
      }

      const tokenRecord = tokens[0];
      if (tokenRecord.used_at) {
        throw new Error('Mã OTP này đã được sử dụng trước đó.');
      }

      if (Number(tokenRecord.is_expired) === 1) {
        throw new Error('Mã OTP đã hết hạn. Vui lòng nhấn "Gửi lại mã OTP" để nhận mã mới.');
      }

      // Đánh dấu OTP đã dùng
      await connection.execute('UPDATE user_tokens SET used_at = NOW() WHERE id = ?', [tokenRecord.id]);

      // Kích hoạt người dùng thành ACTIVE
      await connection.execute(
        `UPDATE users SET status = 'ACTIVE', email_verified_at = NOW(), phone_verified_at = NOW() WHERE id = ?`,
        [user.id]
      );

      await connection.commit();

      // Đăng nhập tự động: Sinh JWT Tokens
      const tokenPayload: AuthUser = {
        id: user.id,
        role: user.role_code as UserRole,
        email: user.email,
        phone: user.phone,
        fullName: user.full_name,
      };

      const { accessToken, refreshToken } = this.signAuthTokens(tokenPayload);

      return {
        user: tokenPayload,
        patientCode: user.patient_code,
        accessToken,
        refreshToken,
        message: 'Kích hoạt tài khoản thành công! Chào mừng bạn đến với SmileCare.',
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  // 1.2 GỬI LẠI MÃ OTP
  async resendRegistrationOtp(email: string) {
    const [users] = await pool.execute<RowDataPacket[]>(
      `SELECT id, full_name, status FROM users WHERE email = ? LIMIT 1`,
      [email]
    );

    if (users.length === 0) {
      throw new Error('Không tìm thấy thông tin đăng ký cho email này.');
    }

    const user = users[0];
    if (user.status === 'ACTIVE') {
      throw new Error('Tài khoản đã được kích hoạt. Bạn có thể đăng nhập ngay.');
    }

    // Xóa các mã OTP cũ chưa dùng
    await pool.execute(`DELETE FROM user_tokens WHERE user_id = ? AND type = 'OTP'`, [user.id]);

    // Tạo mã OTP mới
    const otp = String(crypto.randomInt(100000, 999999));

    await pool.execute(
      `INSERT INTO user_tokens (user_id, token, type, expires_at)
       VALUES (?, ?, 'OTP', DATE_ADD(NOW(), INTERVAL ? MINUTE))`,
      [user.id, otp, env.OTP_EXPIRES_MINUTES]
    );

    // Gửi email
    const mailResult = await mailService.sendRegistrationOtp(email, user.full_name, otp);
    if (!mailResult.sent && (mailResult.mode === 'failed' || (mailResult.mode === 'console' && env.NODE_ENV === 'production'))) {
      const err: any = new Error(
        `Không thể gửi lại mã OTP tới Gmail ${email} (${mailResult.errorMessage || 'chưa cấu hình kênh gửi email'}).`
      );
      err.statusCode = 503;
      throw err;
    }

    return {
      success: true,
      message: `Đã gửi lại mã OTP mới về Gmail: ${email}`,
    };
  }

  // 2. ĐĂNG NHẬP (Chung cho cả 4 phân hệ)
  async login(identifier: string, passwordPlain: string) {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT u.id, u.email, u.phone, u.password_hash, u.full_name, u.avatar_url, u.status, r.code as role_code
       FROM users u
       JOIN roles r ON u.role_id = r.id
       WHERE u.email = ? OR u.phone = ?
       LIMIT 1`,
      [identifier, identifier]
    );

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
    const isPasswordValid = await bcrypt.compare(passwordPlain, user.password_hash);
    if (!isPasswordValid) {
      throw new Error('Tài khoản hoặc mật khẩu không chính xác');
    }

    // Cập nhật thời điểm đăng nhập gần nhất
    await pool.execute('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);

    const tokenPayload: AuthUser = {
      id: user.id,
      role: user.role_code as UserRole,
      email: user.email,
      phone: user.phone,
      fullName: user.full_name,
    };

    const { accessToken, refreshToken } = this.signAuthTokens(tokenPayload);

    return {
      user: {
        ...tokenPayload,
        avatarUrl: user.avatar_url || undefined,
      },
      accessToken,
      refreshToken,
    };
  }

  // 3. ADMIN MỜI BÁC SĨ HOẶC LỄ TÂN (Admin tạo tài khoản -> gửi email kích hoạt)
  async inviteStaffOrDentist(data: {
    role: 'RECEPTIONIST' | 'DENTIST' | 'ADMIN';
    employeeCode: string;
    fullName: string;
    email: string;
    phone?: string;
    specialty?: string;
    licenseNumber?: string;
    department?: string;
  }) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      // Kiểm tra email hoặc sđt đã tồn tại
      const [existing] = await connection.execute<RowDataPacket[]>(
        'SELECT id FROM users WHERE email = ?',
        [data.email]
      );
      if (existing.length > 0) {
        throw new Error('Email này đã tồn tại trong hệ thống');
      }

      const roleId = await this.getRoleIdByCode(data.role);

      // Mật khẩu tạm thời ngẫu nhiên (sẽ được thay thế khi kích hoạt)
      const tempPasswordHash = await bcrypt.hash(crypto.randomBytes(16).toString('hex'), 10);

      const [userResult] = await connection.execute<ResultSetHeader>(
        `INSERT INTO users (role_id, email, phone, password_hash, full_name, status)
         VALUES (?, ?, ?, ?, ?, 'PENDING_ACTIVATION')`,
        [roleId, data.email, data.phone || null, tempPasswordHash, data.fullName]
      );
      const userId = userResult.insertId;

      // Nếu là Bác sĩ: Lưu vào bảng dentists và tạo lịch làm việc mặc định (T2 - T7)
      if (data.role === 'DENTIST') {
        const [dentistRes] = await connection.execute<ResultSetHeader>(
          `INSERT INTO dentists (user_id, employee_code, specialty, license_number, is_active)
           VALUES (?, ?, ?, ?, 1)`,
          [
            userId,
            data.employeeCode,
            data.specialty || 'Nha khoa tổng quát',
            data.licenseNumber || null,
          ]
        );
        const newDentistId = dentistRes.insertId;
        for (let day = 0; day <= 6; day++) {
          await connection.execute(
            `INSERT INTO dentist_schedules (dentist_id, day_of_week, start_time, end_time, slot_duration_minutes, is_active)
             VALUES (?, ?, '08:00:00', '17:30:00', 30, 1)`,
            [newDentistId, day]
          );
        }
      } else if (data.role === 'RECEPTIONIST' || data.role === 'ADMIN') {
        // Nếu là Lễ tân hoặc Quản trị: Lưu vào bảng staff
        await connection.execute(
          `INSERT INTO staff (user_id, employee_code, department, is_active)
           VALUES (?, ?, ?, 1)`,
          [userId, data.employeeCode, data.department || (data.role === 'ADMIN' ? 'ADMINISTRATION' : 'RECEPTION')]
        );
      }

      // Tạo Activation Token (thời hạn 48 giờ)
      const token = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + env.ACTIVATION_EXPIRES_HOURS * 3600 * 1000);

      await connection.execute(
        `INSERT INTO user_tokens (user_id, token, type, expires_at)
         VALUES (?, ?, 'ACTIVATION', ?)`,
        [userId, token, expiresAt]
      );

      await connection.commit();

      const activationLink = `${env.FRONTEND_URL}/activate?token=${token}`;

      // Gửi liên kết kích hoạt về Gmail của nhân sự
      const mailResult = await mailService.sendStaffActivationEmail({
        toEmail: data.email,
        fullName: data.fullName,
        role: data.role,
        employeeCode: data.employeeCode,
        activationLink,
        token,
        expiresHours: env.ACTIVATION_EXPIRES_HOURS,
      });

      return {
        userId,
        email: data.email,
        role: data.role,
        activationToken: token,
        activationLink,
        expiresAt,
        emailSent: mailResult.sent,
        emailMode: mailResult.mode,
        emailError: mailResult.errorMessage,
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  // 3.1 ADMIN: GỬI LẠI EMAIL KÍCH HOẠT CHO NHÂN SỰ CHỜ KÍCH HOẠT
  async resendStaffActivation(targetId: number) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [rows] = await connection.execute<RowDataPacket[]>(
        `SELECT
           u.id,
           u.email,
           u.full_name,
           u.status,
           r.code as role_code,
           COALESCE(d.employee_code, s.employee_code, '') as employee_code
         FROM users u
         JOIN roles r ON u.role_id = r.id
         LEFT JOIN dentists d ON d.user_id = u.id
         LEFT JOIN staff s ON s.user_id = u.id
         WHERE u.id = ? LIMIT 1`,
        [targetId]
      );

      if (rows.length === 0) throw new Error('Nhân sự không tồn tại');
      const staff = rows[0];

      if (!['DENTIST', 'RECEPTIONIST', 'ADMIN'].includes(staff.role_code)) {
        throw new Error('Tài khoản này không thuộc phân hệ nhân sự');
      }
      if (!staff.email) {
        throw new Error('Nhân sự chưa có địa chỉ email để gửi liên kết kích hoạt');
      }
      if (staff.status !== 'PENDING_ACTIVATION') {
        throw new Error('Tài khoản này đã được kích hoạt hoặc đang ở trạng thái không chờ kích hoạt');
      }

      // Xóa token kích hoạt cũ chưa dùng để tránh trùng lặp
      await connection.execute(
        `DELETE FROM user_tokens WHERE user_id = ? AND type = 'ACTIVATION' AND used_at IS NULL`,
        [targetId]
      );

      const token = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + env.ACTIVATION_EXPIRES_HOURS * 3600 * 1000);

      await connection.execute(
        `INSERT INTO user_tokens (user_id, token, type, expires_at)
         VALUES (?, ?, 'ACTIVATION', ?)`,
        [targetId, token, expiresAt]
      );

      await connection.commit();

      const activationLink = `${env.FRONTEND_URL}/activate?token=${token}`;
      const mailResult = await mailService.sendStaffActivationEmail({
        toEmail: staff.email,
        fullName: staff.full_name,
        role: staff.role_code as 'DENTIST' | 'RECEPTIONIST' | 'ADMIN',
        employeeCode: staff.employee_code || `NV-${staff.id}`,
        activationLink,
        token,
        expiresHours: env.ACTIVATION_EXPIRES_HOURS,
      });

      return {
        userId: staff.id,
        email: staff.email,
        activationToken: token,
        activationLink,
        expiresAt,
        emailSent: mailResult.sent,
        emailMode: mailResult.mode,
        emailError: mailResult.errorMessage,
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  // 4. BÁC SĨ / LỄ TÂN KÍCH HOẠT TÀI KHOẢN & ĐẶT MẬT KHẨU MỚI
  async activateAccount(token: string, newPasswordPlain: string) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      // Kiểm tra token hợp lệ và còn hạn
      const [tokenRows] = await connection.execute<RowDataPacket[]>(
        `SELECT ut.id as token_id, ut.user_id, ut.expires_at, ut.used_at, u.email, u.full_name, r.code as role_code
         FROM user_tokens ut
         JOIN users u ON ut.user_id = u.id
         JOIN roles r ON u.role_id = r.id
         WHERE ut.token = ? AND ut.type = 'ACTIVATION'
         LIMIT 1`,
        [token]
      );

      if (tokenRows.length === 0) {
        throw new Error('Mã kích hoạt không tồn tại hoặc không hợp lệ. Vui lòng kiểm tra lại liên kết trong email hoặc liên hệ Quản trị viên.');
      }

      const tokenRecord = tokenRows[0];

      if (tokenRecord.used_at) {
        throw new Error('Liên kết kích hoạt này đã được sử dụng trước đó');
      }

      if (tokenRecord.expires_at && new Date(tokenRecord.expires_at) < new Date()) {
        throw new Error('Liên kết kích hoạt đã hết hạn. Vui lòng liên hệ Quản trị viên để nhận mã mới');
      }

      // Băm mật khẩu mới
      const newPasswordHash = await bcrypt.hash(newPasswordPlain, 10);

      // Cập nhật người dùng thành ACTIVE
      await connection.execute(
        `UPDATE users 
         SET password_hash = ?, status = 'ACTIVE', email_verified_at = NOW()
         WHERE id = ?`,
        [newPasswordHash, tokenRecord.user_id]
      );

      // Đánh dấu token đã dùng
      await connection.execute(
        'UPDATE user_tokens SET used_at = NOW() WHERE id = ?',
        [tokenRecord.token_id]
      );

      await connection.commit();

      const tokenPayload: AuthUser = {
        id: tokenRecord.user_id,
        role: tokenRecord.role_code as UserRole,
        email: tokenRecord.email,
        fullName: tokenRecord.full_name,
      };

      const { accessToken, refreshToken } = this.signAuthTokens(tokenPayload);

      return {
        user: tokenPayload,
        accessToken,
        refreshToken,
        message: 'Kích hoạt tài khoản thành công! Bạn có thể sử dụng hệ thống ngay bây giờ.',
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  // 5. LẤY THÔNG TIN NGƯỜI DÙNG ĐANG ĐĂNG NHẬP (/me)
  async getCurrentUserProfile(userId: number) {
    let [userRows] = await pool.execute<RowDataPacket[]>(
      `SELECT u.id, u.email, u.phone, u.full_name, u.avatar_url, u.status, r.code as role_code, r.name as role_name
       FROM users u
       JOIN roles r ON u.role_id = r.id
       WHERE u.id = ?
       LIMIT 1`,
      [userId]
    );

    if (userRows.length === 0) {
      throw new Error('Người dùng không tồn tại');
    }

    const user = userRows[0];
    let profileData: any = {};

    if (user.role_code === 'PATIENT') {
      const [patients] = await pool.execute<RowDataPacket[]>(
        'SELECT * FROM patients WHERE user_id = ? LIMIT 1',
        [user.id]
      );
      if (patients.length === 0) {
        // Tự động đảm bảo hồ sơ bệnh nhân luôn tồn tại
        const patientCode = `BN-${new Date().getFullYear()}-${String(user.id).padStart(4, '0')}`;
        await pool.execute(
          `INSERT INTO patients (user_id, patient_code, full_name, phone, email, gender)
           VALUES (?, ?, ?, ?, ?, 'OTHER')`,
          [user.id, patientCode, user.full_name, user.phone, user.email]
        );
        const [newPatients] = await pool.execute<RowDataPacket[]>(
          'SELECT * FROM patients WHERE user_id = ? LIMIT 1',
          [user.id]
        );
        profileData = { patient: newPatients[0] || null };
      } else {
        profileData = { patient: patients[0] || null };
      }
    } else if (user.role_code === 'DENTIST') {
      const [dentists] = await pool.execute<RowDataPacket[]>(
        'SELECT * FROM dentists WHERE user_id = ? LIMIT 1',
        [user.id]
      );
      profileData = { dentist: dentists[0] || null };
    } else if (user.role_code === 'RECEPTIONIST' || user.role_code === 'ADMIN') {
      const [staff] = await pool.execute<RowDataPacket[]>(
        'SELECT * FROM staff WHERE user_id = ? LIMIT 1',
        [user.id]
      );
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
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT
         u.id,
         u.email,
         u.phone,
         u.full_name,
         u.avatar_url,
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
       ORDER BY r.code, u.full_name`
    );
    return rows;
  }

  // 7. ADMIN: CẬP NHẬT THÔNG TIN NHÂN SỰ
  async updateUser(
    targetId: number,
    requesterId: number,
    data: { fullName?: string; phone?: string; specialty?: string; department?: string }
  ) {
    if (targetId === requesterId) {
      // Admin tự sửa chính mình — cho phép chỉ cập nhật users table
    }

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      // Lấy role của target user
      const [userRows] = await connection.execute<RowDataPacket[]>(
        `SELECT u.id, r.code as role_code FROM users u JOIN roles r ON u.role_id = r.id WHERE u.id = ? LIMIT 1`,
        [targetId]
      );
      if (userRows.length === 0) throw new Error('Người dùng không tồn tại');
      const roleCode = userRows[0].role_code as string;

      // Cập nhật bảng users
      if (data.fullName || data.phone !== undefined) {
        const fields: string[] = [];
        const values: any[] = [];
        if (data.fullName) { fields.push('full_name = ?'); values.push(data.fullName); }
        if (data.phone !== undefined) { fields.push('phone = ?'); values.push(data.phone || null); }
        if (fields.length > 0) {
          values.push(targetId);
          await connection.execute(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, values);
        }
      }

      // Cập nhật bảng profile phụ theo role
      if (roleCode === 'DENTIST' && data.specialty) {
        await connection.execute('UPDATE dentists SET specialty = ? WHERE user_id = ?', [data.specialty, targetId]);
      } else if ((roleCode === 'RECEPTIONIST' || roleCode === 'ADMIN') && data.department) {
        await connection.execute('UPDATE staff SET department = ? WHERE user_id = ?', [data.department, targetId]);
      }

      await connection.commit();
      return { updated: true };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  // 8. ADMIN: KHÓA / MỞ KHÓA TÀI KHOẢN
  async updateUserStatus(targetId: number, requesterId: number, newStatus: 'ACTIVE' | 'SUSPENDED') {
    if (targetId === requesterId) throw new Error('Không thể khóa tài khoản của chính mình');

    const [result] = await pool.execute<ResultSetHeader>(
      `UPDATE users SET status = ? WHERE id = ? AND id != ?`,
      [newStatus, targetId, requesterId]
    );
    if (result.affectedRows === 0) throw new Error('Người dùng không tồn tại hoặc không thể thao tác');
    return { updated: true, status: newStatus };
  }

  // 9. ADMIN: XÓA TÀI KHOẢN NHÂN SỰ (cascade dentists/staff via FK or manual)
  async deleteUser(targetId: number, requesterId: number) {
    if (targetId === requesterId) throw new Error('Không thể xóa tài khoản của chính mình');

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      // Kiểm tra user tồn tại và không phải bệnh nhân
      const [userRows] = await connection.execute<RowDataPacket[]>(
        `SELECT u.id, r.code as role_code FROM users u JOIN roles r ON u.role_id = r.id WHERE u.id = ? LIMIT 1`,
        [targetId]
      );
      if (userRows.length === 0) throw new Error('Người dùng không tồn tại');
      if (userRows[0].role_code === 'PATIENT') throw new Error('Không thể xóa tài khoản bệnh nhân từ đây');

      // Xóa các bản ghi liên quan (nếu FK không có CASCADE)
      await connection.execute('DELETE FROM user_tokens WHERE user_id = ?', [targetId]);
      await connection.execute('DELETE FROM dentists WHERE user_id = ?', [targetId]);
      await connection.execute('DELETE FROM staff WHERE user_id = ?', [targetId]);
      await connection.execute('DELETE FROM users WHERE id = ?', [targetId]);

      await connection.commit();
      return { deleted: true };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  // 10. ADMIN: LẤY DANH SÁCH TÀI KHOẢN BỆNH NHÂN
  async listPatientAccounts(search?: string, status?: string) {
    let whereClause = "WHERE r.code = 'PATIENT'";
    const params: any[] = [];

    if (status && ['ACTIVE', 'PENDING_ACTIVATION', 'SUSPENDED'].includes(status)) {
      whereClause += ' AND u.status = ?';
      params.push(status);
    }

    if (search && search.trim()) {
      const kw = `%${search.trim()}%`;
      whereClause += ' AND (u.full_name LIKE ? OR u.email LIKE ? OR u.phone LIKE ? OR p.patient_code LIKE ?)';
      params.push(kw, kw, kw, kw);
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT
         u.id,
         u.email,
         u.phone,
         u.full_name,
         u.avatar_url,
         u.status,
         u.email_verified_at,
         u.last_login_at,
         u.created_at,
         p.id as patient_id,
         p.patient_code,
         p.gender,
         p.dob,
         p.address,
         COALESCE(apt.appointment_count, 0) as appointment_count
       FROM users u
       JOIN roles r ON u.role_id = r.id
       LEFT JOIN patients p ON p.user_id = u.id
       LEFT JOIN (
         SELECT patient_id, COUNT(*) as appointment_count
         FROM appointments
         GROUP BY patient_id
       ) apt ON apt.patient_id = p.id
       ${whereClause}
       ORDER BY u.created_at DESC, u.id DESC`,
      params
    );

    return rows;
  }

  // 11. ADMIN: TẠO TÀI KHOẢN BỆNH NHÂN MỚI (Kích hoạt sẵn ACTIVE)
  async createPatientAccount(data: {
    fullName: string;
    phone: string;
    email: string;
    password: string;
    gender?: 'MALE' | 'FEMALE' | 'OTHER';
    dob?: string;
    address?: string;
  }) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [existing] = await connection.execute<RowDataPacket[]>(
        'SELECT id, email, phone FROM users WHERE email = ? OR phone = ? LIMIT 1',
        [data.email, data.phone]
      );
      if (existing.length > 0) {
        if (existing[0].email === data.email) {
          throw new Error('Email này đã tồn tại trong hệ thống');
        }
        throw new Error('Số điện thoại này đã được sử dụng');
      }

      const roleId = await this.getRoleIdByCode('PATIENT');
      const passwordHash = await bcrypt.hash(data.password, 10);

      const [userResult] = await connection.execute<ResultSetHeader>(
        `INSERT INTO users (role_id, email, phone, password_hash, full_name, status, email_verified_at)
         VALUES (?, ?, ?, ?, ?, 'ACTIVE', NOW())`,
        [roleId, data.email, data.phone, passwordHash, data.fullName]
      );
      const userId = userResult.insertId;

      const patientCode = `BN-${new Date().getFullYear()}-${String(userId).padStart(4, '0')}`;
      await connection.execute(
        `INSERT INTO patients (user_id, patient_code, full_name, gender, dob, phone, email, address)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          patientCode,
          data.fullName,
          data.gender || 'OTHER',
          data.dob ? data.dob : null,
          data.phone,
          data.email,
          data.address ? data.address : null,
        ]
      );

      await connection.commit();
      return {
        id: userId,
        patientCode,
        email: data.email,
        fullName: data.fullName,
        status: 'ACTIVE',
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  // Helper kiểm tra tài khoản có tồn tại và thuộc vai trò PATIENT hay không
  private async assertPatientAccount(
    executor: { execute: typeof pool.execute },
    targetId: number
  ): Promise<RowDataPacket> {
    const [userRows] = await executor.execute<RowDataPacket[]>(
      `SELECT u.id, u.email, u.phone, u.full_name, u.status, r.code as role_code
       FROM users u
       JOIN roles r ON u.role_id = r.id
       WHERE u.id = ? LIMIT 1`,
      [targetId]
    );
    if (userRows.length === 0) throw new Error('Tài khoản bệnh nhân không tồn tại');
    if (userRows[0].role_code !== 'PATIENT') {
      throw new Error('Tài khoản này không phải tài khoản bệnh nhân');
    }
    return userRows[0];
  }

  // 12. ADMIN: CẬP NHẬT THÔNG TIN TÀI KHOẢN BỆNH NHÂN
  async updatePatientAccount(
    targetId: number,
    data: {
      fullName?: string;
      phone?: string;
      email?: string;
      gender?: 'MALE' | 'FEMALE' | 'OTHER';
      dob?: string | null;
      address?: string | null;
    }
  ) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      await this.assertPatientAccount(connection, targetId);

      if (data.email) {
        const [dupEmail] = await connection.execute<RowDataPacket[]>(
          'SELECT id FROM users WHERE email = ? AND id != ? LIMIT 1',
          [data.email, targetId]
        );
        if (dupEmail.length > 0) throw new Error('Email này đã được tài khoản khác sử dụng');
      }

      if (data.phone) {
        const [dupPhone] = await connection.execute<RowDataPacket[]>(
          'SELECT id FROM users WHERE phone = ? AND id != ? LIMIT 1',
          [data.phone, targetId]
        );
        if (dupPhone.length > 0) throw new Error('Số điện thoại này đã được tài khoản khác sử dụng');
      }

      const userFields: string[] = [];
      const userValues: any[] = [];
      if (data.fullName) { userFields.push('full_name = ?'); userValues.push(data.fullName); }
      if (data.phone) { userFields.push('phone = ?'); userValues.push(data.phone); }
      if (data.email) { userFields.push('email = ?'); userValues.push(data.email); }
      if (userFields.length > 0) {
        userValues.push(targetId);
        await connection.execute(`UPDATE users SET ${userFields.join(', ')} WHERE id = ?`, userValues);
      }

      const [patientRows] = await connection.execute<RowDataPacket[]>(
        'SELECT id FROM patients WHERE user_id = ? LIMIT 1',
        [targetId]
      );

      if (patientRows.length > 0) {
        const patientFields: string[] = [];
        const patientValues: any[] = [];
        if (data.fullName) { patientFields.push('full_name = ?'); patientValues.push(data.fullName); }
        if (data.phone) { patientFields.push('phone = ?'); patientValues.push(data.phone); }
        if (data.email) { patientFields.push('email = ?'); patientValues.push(data.email); }
        if (data.gender) { patientFields.push('gender = ?'); patientValues.push(data.gender); }
        if (data.dob !== undefined) { patientFields.push('dob = ?'); patientValues.push(data.dob ? data.dob : null); }
        if (data.address !== undefined) {
          patientFields.push('address = ?');
          patientValues.push(data.address ? data.address : null);
        }
        if (patientFields.length > 0) {
          patientValues.push(targetId);
          await connection.execute(`UPDATE patients SET ${patientFields.join(', ')} WHERE user_id = ?`, patientValues);
        }
      }

      await connection.commit();
      return { updated: true };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  // 13. ADMIN: KÍCH HOẠT / KHÓA / MỞ KHÓA TÀI KHOẢN BỆNH NHÂN
  async updatePatientAccountStatus(targetId: number, newStatus: 'ACTIVE' | 'SUSPENDED') {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      await this.assertPatientAccount(connection, targetId);

      if (newStatus === 'ACTIVE') {
        await connection.execute(
          `UPDATE users
           SET status = 'ACTIVE', email_verified_at = COALESCE(email_verified_at, NOW())
           WHERE id = ?`,
          [targetId]
        );
        await connection.execute(
          `DELETE FROM user_tokens WHERE user_id = ? AND type = 'OTP' AND used_at IS NULL`,
          [targetId]
        );
      } else {
        await connection.execute(`UPDATE users SET status = 'SUSPENDED' WHERE id = ?`, [targetId]);
      }

      await connection.commit();
      return { updated: true, status: newStatus };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  // 14. ADMIN: ĐẶT LẠI MẬT KHẨU CHO TÀI KHOẢN BỆNH NHÂN
  async resetPatientPassword(targetId: number, newPasswordPlain: string) {
    await this.assertPatientAccount(pool, targetId);

    const passwordHash = await bcrypt.hash(newPasswordPlain, 10);
    await pool.execute('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, targetId]);
    return { updated: true };
  }

  // 15. ADMIN: XÓA TÀI KHOẢN BỆNH NHÂN (giữ hồ sơ y tế nếu đã phát sinh lịch hẹn/bệnh án/hóa đơn)
  async deletePatientAccount(targetId: number) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      await this.assertPatientAccount(connection, targetId);

      const [patientRows] = await connection.execute<RowDataPacket[]>(
        'SELECT id FROM patients WHERE user_id = ? LIMIT 1',
        [targetId]
      );

      let preservedClinicalRecord = false;
      if (patientRows.length > 0) {
        const patientId = patientRows[0].id;
        const [usageRows] = await connection.execute<RowDataPacket[]>(
          `SELECT
             (SELECT COUNT(*) FROM appointments WHERE patient_id = ?) +
             (SELECT COUNT(*) FROM queue_entries WHERE patient_id = ?) +
             (SELECT COUNT(*) FROM encounters WHERE patient_id = ?) +
             (SELECT COUNT(*) FROM prescriptions WHERE patient_id = ?) +
             (SELECT COUNT(*) FROM invoices WHERE patient_id = ?) as ref_count`,
          [patientId, patientId, patientId, patientId, patientId]
        );

        if (Number(usageRows[0]?.ref_count || 0) > 0) {
          await connection.execute('UPDATE patients SET user_id = NULL WHERE id = ?', [patientId]);
          preservedClinicalRecord = true;
        } else {
          await connection.execute('DELETE FROM patients WHERE id = ?', [patientId]);
        }
      }

      await connection.execute('DELETE FROM user_tokens WHERE user_id = ?', [targetId]);
      await connection.execute('DELETE FROM users WHERE id = ?', [targetId]);

      await connection.commit();
      return { deleted: true, preservedClinicalRecord };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  // 16. CẬP NHẬT THÔNG TIN CÁ NHÂN CỦA NGƯỜI DÙNG ĐANG ĐĂNG NHẬP (/me)
  async updateMyProfile(
    userId: number,
    data: {
      fullName: string;
      phone?: string | null;
      email: string;
      dob?: string | null;
      gender?: 'MALE' | 'FEMALE' | 'OTHER';
      address?: string | null;
      avatarUrl?: string | null;
      department?: string | null;
      specialty?: string | null;
      licenseNumber?: string | null;
      experienceYears?: number | null;
      roomNumber?: string | null;
      bio?: string | null;
    }
  ) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [userRows] = await connection.execute<RowDataPacket[]>(
        `SELECT u.id, u.avatar_url, r.code as role_code
         FROM users u
         JOIN roles r ON u.role_id = r.id
         WHERE u.id = ? LIMIT 1`,
        [userId]
      );
      if (userRows.length === 0) throw new Error('Người dùng không tồn tại');
      const roleCode = userRows[0].role_code as UserRole;

      const normalizedPhone = data.phone ? data.phone.trim() : null;
      if (roleCode === 'PATIENT' && !normalizedPhone) {
        throw new Error('Vui lòng nhập số điện thoại');
      }

      const [dupEmail] = await connection.execute<RowDataPacket[]>(
        'SELECT id FROM users WHERE email = ? AND id != ? LIMIT 1',
        [data.email, userId]
      );
      if (dupEmail.length > 0) {
        throw new Error('Địa chỉ Gmail / Email này đã được tài khoản khác sử dụng');
      }

      if (normalizedPhone) {
        const [dupPhone] = await connection.execute<RowDataPacket[]>(
          'SELECT id FROM users WHERE phone = ? AND id != ? LIMIT 1',
          [normalizedPhone, userId]
        );
        if (dupPhone.length > 0) {
          throw new Error('Số điện thoại này đã được tài khoản khác sử dụng');
        }
      }

      const userFields = ['full_name = ?', 'email = ?', 'phone = ?'];
      const userValues: any[] = [data.fullName, data.email, normalizedPhone];
      if (data.avatarUrl !== undefined) {
        userFields.push('avatar_url = ?');
        userValues.push(data.avatarUrl ? data.avatarUrl : null);
      }
      userValues.push(userId);
      await connection.execute(`UPDATE users SET ${userFields.join(', ')} WHERE id = ?`, userValues);

      if (roleCode === 'PATIENT') {
        const [patientRows] = await connection.execute<RowDataPacket[]>(
          'SELECT id FROM patients WHERE user_id = ? LIMIT 1',
          [userId]
        );

        if (patientRows.length > 0) {
          const patientFields = ['full_name = ?', 'email = ?', 'phone = ?'];
          const patientValues: any[] = [data.fullName, data.email, normalizedPhone];
          if (data.dob !== undefined) {
            patientFields.push('dob = ?');
            patientValues.push(data.dob ? data.dob : null);
          }
          if (data.gender !== undefined) {
            patientFields.push('gender = ?');
            patientValues.push(data.gender);
          }
          if (data.address !== undefined) {
            patientFields.push('address = ?');
            patientValues.push(data.address ? data.address : null);
          }
          patientValues.push(userId);
          await connection.execute(
            `UPDATE patients SET ${patientFields.join(', ')} WHERE user_id = ?`,
            patientValues
          );
        } else {
          const patientCode = `BN-${new Date().getFullYear()}-${String(userId).padStart(4, '0')}`;
          await connection.execute(
            `INSERT INTO patients (user_id, patient_code, full_name, gender, dob, phone, email, address)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              userId,
              patientCode,
              data.fullName,
              data.gender || 'OTHER',
              data.dob ? data.dob : null,
              normalizedPhone,
              data.email,
              data.address ? data.address : null,
            ]
          );
        }
      } else if (roleCode === 'DENTIST') {
        const dentistFields: string[] = [];
        const dentistValues: any[] = [];
        if (data.specialty !== undefined) {
          dentistFields.push('specialty = ?');
          dentistValues.push(data.specialty || 'Nha khoa tổng quát');
        }
        if (data.licenseNumber !== undefined) {
          dentistFields.push('license_number = ?');
          dentistValues.push(data.licenseNumber || null);
        }
        if (data.experienceYears !== undefined) {
          dentistFields.push('experience_years = ?');
          dentistValues.push(data.experienceYears ?? 0);
        }
        if (data.roomNumber !== undefined) {
          dentistFields.push('room_number = ?');
          dentistValues.push(data.roomNumber || null);
        }
        if (data.bio !== undefined) {
          dentistFields.push('bio = ?');
          dentistValues.push(data.bio || null);
        }
        if (dentistFields.length > 0) {
          dentistValues.push(userId);
          await connection.execute(
            `UPDATE dentists SET ${dentistFields.join(', ')} WHERE user_id = ?`,
            dentistValues
          );
        }
      } else if (roleCode === 'RECEPTIONIST' || roleCode === 'ADMIN') {
        if (data.department !== undefined) {
          await connection.execute('UPDATE staff SET department = ? WHERE user_id = ?', [
            data.department || (roleCode === 'ADMIN' ? 'ADMINISTRATION' : 'RECEPTION'),
            userId,
          ]);
        }
      }

      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }

    return this.getCurrentUserProfile(userId);
  }

  // 17. TẢI LÊN ẢNH ĐẠI DIỆN CÁ NHÂN (/me/avatar)
  async uploadMyAvatar(userId: number, imageBase64: string) {
    const match = /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/i.exec(imageBase64.trim());
    if (!match) {
      throw new Error('Định dạng ảnh không hợp lệ. Chỉ hỗ trợ PNG, JPG, WEBP hoặc GIF');
    }

    const rawExt = match[1].toLowerCase();
    const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;
    const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');

    const maxBytes = 2 * 1024 * 1024; // 2MB
    if (buffer.length === 0 || buffer.length > maxBytes) {
      throw new Error('Kích thước ảnh đại diện tối đa 2MB');
    }

    const [userRows] = await pool.execute<RowDataPacket[]>(
      'SELECT id, avatar_url FROM users WHERE id = ? LIMIT 1',
      [userId]
    );
    if (userRows.length === 0) {
      throw new Error('Người dùng không tồn tại');
    }

    const avatarsDir = path.resolve(__dirname, '../../../uploads/avatars');
    fs.mkdirSync(avatarsDir, { recursive: true });

    const fileName = `avatar-${userId}-${Date.now()}.${ext}`;
    const filePath = path.join(avatarsDir, fileName);
    fs.writeFileSync(filePath, buffer);

    const oldAvatarUrl = userRows[0].avatar_url as string | null;
    const newAvatarUrl = `/api/uploads/avatars/${fileName}`;

    await pool.execute('UPDATE users SET avatar_url = ? WHERE id = ?', [newAvatarUrl, userId]);

    if (oldAvatarUrl && oldAvatarUrl.startsWith('/api/uploads/avatars/')) {
      const oldFilePath = path.join(avatarsDir, path.basename(oldAvatarUrl));
      if (oldFilePath !== filePath && fs.existsSync(oldFilePath)) {
        fs.unlink(oldFilePath, () => {});
      }
    }

    return this.getCurrentUserProfile(userId);
  }

  // 18. ĐỔI MẬT KHẨU CÁ NHÂN (/change-password)
  async changePassword(userId: number, currentPassword: string, newPassword: string) {
    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT id, password_hash FROM users WHERE id = ? LIMIT 1',
      [userId]
    );
    if (rows.length === 0) {
      throw new Error('Người dùng không tồn tại');
    }

    const isCurrentValid = await bcrypt.compare(currentPassword, rows[0].password_hash);
    if (!isCurrentValid) {
      throw new Error('Mật khẩu hiện tại không chính xác');
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await pool.execute('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, userId]);
    return { updated: true };
  }
}

export const authService = new AuthService();
