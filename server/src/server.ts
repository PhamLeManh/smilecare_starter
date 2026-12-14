import app from './app';
import { env } from './config/env';
import { testDbConnection, ensureFullWeekDentistSchedules, ensureClinicalTables } from './database/db';

async function startServer() {
  // Kiểm tra kết nối cơ sở dữ liệu
  const dbConnected = await testDbConnection();
  if (dbConnected) {
    await ensureFullWeekDentistSchedules();
    await ensureClinicalTables();
  }

  const server = app.listen(env.PORT, () => {
    console.log(`====================================================`);
    console.log(`🦷 SmileCare Backend API đang chạy tại: http://localhost:${env.PORT}`);
    console.log(`📡 Môi trường: ${env.NODE_ENV}`);
    console.log(`🔗 Kiểm tra sức khỏe hệ thống: http://localhost:${env.PORT}/health`);
    console.log(`🔐 Auth Endpoints: http://localhost:${env.PORT}/api/auth`);
    console.log(
      env.SMTP.USER && env.SMTP.PASS
        ? `📧 SMTP Mailer: Đã cấu hình (${env.SMTP.USER})`
        : `⚠️ SMTP Mailer: Chưa cấu hình SMTP_USER / SMTP_PASS (OTP sẽ chỉ in ra console)`
    );
    console.log(`====================================================`);
  });

  // Graceful shutdown
  const handleExit = (signal: string) => {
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
