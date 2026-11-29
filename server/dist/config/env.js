"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.env = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
dotenv_1.default.config({ path: path_1.default.resolve(__dirname, '../../.env') });
exports.env = {
    PORT: parseInt(process.env.PORT || '5000', 10),
    NODE_ENV: process.env.NODE_ENV || 'development',
    DB: {
        HOST: process.env.DB_HOST || '127.0.0.1',
        PORT: parseInt(process.env.DB_PORT || '3306', 10),
        USER: process.env.DB_USER || 'root',
        PASSWORD: process.env.DB_PASSWORD || '',
        NAME: process.env.DB_NAME || 'smilecare_db',
    },
    JWT: {
        ACCESS_SECRET: process.env.JWT_ACCESS_SECRET || 'smilecare_access_secret_2026',
        ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN || '1d',
        REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'smilecare_refresh_secret_2026',
        REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    },
    ACTIVATION_EXPIRES_HOURS: parseInt(process.env.ACTIVATION_EXPIRES_HOURS || '48', 10),
    FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:5173',
    SMTP: {
        SERVICE: process.env.SMTP_SERVICE || 'gmail',
        HOST: process.env.SMTP_HOST || 'smtp.gmail.com',
        PORT: parseInt(process.env.SMTP_PORT || '587', 10),
        USER: process.env.SMTP_USER || process.env.EMAIL_USER || '',
        PASS: process.env.SMTP_PASS || process.env.EMAIL_PASS || '',
        FROM: process.env.SMTP_FROM || 'SmileCare Dental Clinic <no-reply@smilecare.vn>',
    },
    OTP_EXPIRES_MINUTES: parseInt(process.env.OTP_EXPIRES_MINUTES || '10', 10),
};
