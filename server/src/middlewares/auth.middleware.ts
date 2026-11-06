import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { RowDataPacket } from 'mysql2/promise';
import { pool } from '../database/db';
import { env } from '../config/env';
import { sendError } from '../shared/response';
import { AuthUser, UserRole } from '../shared/types';

export const authenticateJWT = async (req: Request, res: Response, next: NextFunction): Promise<any> => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return sendError(res, 'Chưa đăng nhập hoặc thiếu Bearer Token', 401);
  }

  const token = authHeader.split(' ')[1];

  // Hỗ trợ mock token cho chế độ kiểm thử / chuyển vai trò nhanh (Dev Role Switcher)
  if (token && token.startsWith('mock_token_for_')) {
    const roleKey = token.replace('mock_token_for_', '').toUpperCase() as UserRole;
    try {
      let targetEmail = '';
      if (roleKey === 'PATIENT') targetEmail = 'phamlemanh07022005@gmail.com';
      else if (roleKey === 'RECEPTIONIST') targetEmail = 'thao.reception@smilecare.vn';
      else if (roleKey === 'DENTIST') targetEmail = 'nam.dentist@smilecare.vn';
      else if (roleKey === 'ADMIN') targetEmail = 'admin@smilecare.vn';

      const [rows] = await pool.execute<RowDataPacket[]>(
        `SELECT u.id, u.email, u.phone, u.full_name, r.code as role_code 
         FROM users u 
         JOIN roles r ON u.role_id = r.id 
         WHERE u.email = ? OR r.code = ?
         ORDER BY (u.email = ?) DESC, u.id ASC
         LIMIT 1`,
        [targetEmail, roleKey, targetEmail]
      );

      if (rows.length > 0) {
        req.user = {
          id: rows[0].id,
          role: rows[0].role_code as UserRole,
          fullName: rows[0].full_name,
          email: rows[0].email,
          phone: rows[0].phone,
        };
        return next();
      }
    } catch {
      // Fallback nếu kết nối DB tạm thời gián đoạn
    }

    if (roleKey === 'PATIENT') {
      req.user = { id: 1, role: 'PATIENT', fullName: 'Phạm Lê Mạnh', email: 'phamlemanh07022005@gmail.com', phone: '0799079636' };
      return next();
    } else if (roleKey === 'RECEPTIONIST') {
      req.user = { id: 2, role: 'RECEPTIONIST', fullName: 'Trần Thị Thu Thảo', email: 'thao.reception@smilecare.vn' };
      return next();
    } else if (roleKey === 'DENTIST') {
      req.user = { id: 3, role: 'DENTIST', fullName: 'ThS. BS. Nguyễn Hoàng Nam', email: 'nam.dentist@smilecare.vn' };
      return next();
    } else if (roleKey === 'ADMIN') {
      req.user = { id: 4, role: 'ADMIN', fullName: 'Lê Minh Tuấn (Admin)', email: 'admin@smilecare.vn' };
      return next();
    }
  }

  try {
    const decoded = jwt.verify(token, env.JWT.ACCESS_SECRET) as AuthUser;
    req.user = decoded;
    return next();
  } catch (error: any) {
    if (error.name === 'TokenExpiredError') {
      return sendError(res, 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại', 401);
    }
    return sendError(res, 'Token xác thực không hợp lệ', 401);
  }
};

export const authorizeRoles = (...allowedRoles: UserRole[]) => {
  return (req: Request, res: Response, next: NextFunction): any => {
    if (!req.user) {
      return sendError(res, 'Chưa xác thực người dùng', 401);
    }

    if (!allowedRoles.includes(req.user.role)) {
      return sendError(
        res,
        `Quyền truy cập bị từ chối. Chức năng này yêu cầu quyền: ${allowedRoles.join(', ')}`,
        403
      );
    }

    return next();
  };
};
