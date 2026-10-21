"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authorizeRoles = exports.authenticateJWT = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const env_1 = require("../config/env");
const response_1 = require("../shared/response");
const authenticateJWT = (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return (0, response_1.sendError)(res, 'Chưa đăng nhập hoặc thiếu Bearer Token', 401);
    }
    const token = authHeader.split(' ')[1];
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
