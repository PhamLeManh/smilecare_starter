"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const app_1 = __importDefault(require("./app"));
const env_1 = require("./config/env");
const db_1 = require("./database/db");
async function startServer() {
    // Kiểm tra kết nối cơ sở dữ liệu
    await (0, db_1.testDbConnection)();
    const server = app_1.default.listen(env_1.env.PORT, () => {
        console.log(`====================================================`);
        console.log(`🦷 SmileCare Backend API đang chạy tại: http://localhost:${env_1.env.PORT}`);
        console.log(`📡 Môi trường: ${env_1.env.NODE_ENV}`);
        console.log(`🔗 Kiểm tra sức khỏe hệ thống: http://localhost:${env_1.env.PORT}/health`);
        console.log(`🔐 Auth Endpoints: http://localhost:${env_1.env.PORT}/api/auth`);
        console.log(`====================================================`);
    });
    // Graceful shutdown
    const handleExit = (signal) => {
        console.log(`\n[Server] Nhận tín hiệu ${signal}. Đang đóng server an toàn...`);
        server.close(() => {
            console.log('[Server] Đã dừng toàn bộ kết nối. Tạm biệt!');
            process.exit(0);
        });
    };
    process.on('SIGTERM', () => handleExit('SIGTERM'));
    process.on('SIGINT', () => handleExit('SIGINT'));
}
startServer().catch((error) => {
    console.error('[Fatal Error] Không thể khởi động server:', error);
    process.exit(1);
});
