"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.pool = void 0;
exports.testDbConnection = testDbConnection;
exports.query = query;
const promise_1 = __importDefault(require("mysql2/promise"));
const env_1 = require("../config/env");
exports.pool = promise_1.default.createPool({
    host: env_1.env.DB.HOST,
    port: env_1.env.DB.PORT,
    user: env_1.env.DB.USER,
    password: env_1.env.DB.PASSWORD,
    database: env_1.env.DB.NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0,
    timezone: '+07:00',
    charset: 'utf8mb4',
    dateStrings: true,
});
async function testDbConnection() {
    try {
        const connection = await exports.pool.getConnection();
        console.log(`[Database] Kết nối MySQL thành công tới database: ${env_1.env.DB.NAME} (${env_1.env.DB.HOST}:${env_1.env.DB.PORT})`);
        connection.release();
        return true;
    }
    catch (error) {
        console.warn(`[Database Warning] Chưa thể kết nối MySQL (${error.message}). Server vẫn khởi chạy, vui lòng kiểm tra MySQL và database: ${env_1.env.DB.NAME}`);
        return false;
    }
}
async function query(sql, params = []) {
    const [rows] = await exports.pool.execute(sql, params);
    return rows;
}
