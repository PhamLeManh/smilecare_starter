"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authorizeRoles = exports.authenticateJWT = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const db_1 = require("../database/db");
const env_1 = require("../config/env");
const response_1 = require("../shared/response");
const authenticateJWT = async (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return (0, response_1.sendError)(res, 'Chưa đăng nhập hoặc thiếu Bearer Token', 401);
    }
    const token = authHeader.split(' ')[1];
    // Hỗ trợ mock token cho chế độ kiểm thử / chuyển vai trò nhanh (Dev Role Switcher)
    if (token && token.startsWith('mock_token_for_')) {
        const roleKey = token.replace('mock_token_for_', '').toUpperCase();
        try {
            let targetEmail = '';
            if (roleKey === 'PATIENT')
                targetEmail = 'phamlemanh07022005@gmail.com';
            else if (roleKey === 'RECEPTIONIST')
                targetEmail = 'thao.reception@smilecare.vn';
            else if (roleKey === 'DENTIST')
                targetEmail = 'nam.dentist@smilecare.vn';
            else if (roleKey === 'ADMIN')
                targetEmail = 'admin@smilecare.vn';
            const [rows] = await db_1.pool.execute(`SELECT u.id, u.email, u.phone, u.full_name, r.code as role_code 
         FROM users u 
         JOIN roles r ON u.role_id = r.id 
         WHERE u.email = ? OR r.code = ?
         ORDER BY (u.email = ?) DESC, u.id ASC
         LIMIT 1`, [targetEmail, roleKey, targetEmail]);
            if (rows.length > 0) {
                req.user = {
                    id: rows[0].id,
                    role: rows[0].role_code,
                    fullName: rows[0].full_name,
                    email: rows[0].email,
                    phone: rows[0].phone,
                };
                return next();
            }
        }
        catch {
            // Fallback nếu kết nối DB tạm thời gián đoạn
        }
        if (roleKey === 'PATIENT') {
            req.user = { id: 1, role: 'PATIENT', fullName: 'Phạm Lê Mạnh', email: 'phamlemanh07022005@gmail.com', phone: '0799079636' };
            return next();
        }
        else if (roleKey === 'RECEPTIONIST') {
            req.user = { id: 2, role: 'RECEPTIONIST', fullName: 'Trần Thị Thu Thảo', email: 'thao.reception@smilecare.vn' };
            return next();
        }
        else if (roleKey === 'DENTIST') {
            req.user = { id: 3, role: 'DENTIST', fullName: 'ThS. BS. Nguyễn Hoàng Nam', email: 'nam.dentist@smilecare.vn' };
            return next();
        }
        else if (roleKey === 'ADMIN') {
            req.user = { id: 4, role: 'ADMIN', fullName: 'Lê Minh Tuấn (Admin)', email: 'admin@smilecare.vn' };
            return next();
        }
    }
    try {
        const decoded = jsonwebtoken_1.default.verify(token, env_1.env.JWT.ACCESS_SECRET);
        req.user = decoded;
        return next();
    }
    catch (error) {
        if (error.name === 'TokenExpiredError') {
            return (0, response_1.sendError)(res, 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại', 401);
        }
        return (0, response_1.sendError)(res, 'Token xác thực không hợp lệ', 401);
    }
};
exports.authenticateJWT = authenticateJWT;
const authorizeRoles = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user) {
            return (0, response_1.sendError)(res, 'Chưa xác thực người dùng', 401);
        }
        if (!allowedRoles.includes(req.user.role)) {
            return (0, response_1.sendError)(res, `Quyền truy cập bị từ chối. Chức năng này yêu cầu quyền: ${allowedRoles.join(', ')}`, 403);
        }
        return next();
    };
};
exports.authorizeRoles = authorizeRoles;
