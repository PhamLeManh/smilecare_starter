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

  const token = authHeader.split(' ')[1]?.trim();
  if (!token) {
    return sendError(res, 'Token xác thực không hợp lệ', 401);
  }

  try {
    const decoded = jwt.verify(token, env.JWT.ACCESS_SECRET, {
      algorithms: ['HS256'],
    }) as AuthUser;

    if (!decoded || typeof decoded.id !== 'number' || !decoded.role) {
      return sendError(res, 'Payload token không hợp lệ', 401);
    }

    // Xác minh trạng thái tài khoản hiện tại trong CSDL (chặn tài khoản đã bị khóa hoặc xóa)
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT u.id, u.email, u.phone, u.full_name, u.status, r.code as role_code
       FROM users u
       JOIN roles r ON u.role_id = r.id
       WHERE u.id = ?
       LIMIT 1`,
      [decoded.id]
    );

    if (rows.length === 0) {
      return sendError(res, 'Tài khoản không còn tồn tại trong hệ thống', 401);
    }

    const dbUser = rows[0];
    if (dbUser.status === 'SUSPENDED') {
      return sendError(res, 'Tài khoản của bạn đã bị khóa hoặc tạm ngưng hoạt động', 403);
    }
    if (dbUser.status !== 'ACTIVE') {
      return sendError(res, 'Tài khoản chưa được kích hoạt', 403);
    }

    req.user = {
      id: dbUser.id,
      role: dbUser.role_code as UserRole,
      email: dbUser.email,
      phone: dbUser.phone,
      fullName: dbUser.full_name,
    };
    return next();
  } catch (error: any) {
    if (error.name === 'TokenExpiredError') {
      return sendError(res, 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại', 401);
    }
    return sendError(res, 'Token xác thực không hợp lệ', 401);
  }
};

export const optionalAuthenticateJWT = async (req: Request, _res: Response, next: NextFunction): Promise<any> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }
  const token = authHeader.split(' ')[1]?.trim();
  if (!token) {
    return next();
  }
  try {
    const decoded = jwt.verify(token, env.JWT.ACCESS_SECRET, {
      algorithms: ['HS256'],
    }) as AuthUser;
    if (decoded && typeof decoded.id === 'number') {
      const [rows] = await pool.execute<RowDataPacket[]>(
        `SELECT u.id, u.email, u.phone, u.full_name, u.status, r.code as role_code
         FROM users u
         JOIN roles r ON u.role_id = r.id
         WHERE u.id = ? AND u.status = 'ACTIVE'
         LIMIT 1`,
        [decoded.id]
      );
      if (rows.length > 0) {
        req.user = {
          id: rows[0].id,
          role: rows[0].role_code as UserRole,
          email: rows[0].email,
          phone: rows[0].phone,
          fullName: rows[0].full_name,
        };
      }
    }
  } catch {
    // Public route: ignore invalid/expired optional token
  }
  return next();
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
