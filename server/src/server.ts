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
    const mailTransportLabel = env.SMTP.BREVO_API_KEY
      ? 'Brevo HTTPS API (Port 443)'
      : env.SMTP.RESEND_API_KEY
      ? 'Resend HTTPS API (Port 443)'
      : env.SMTP.WEBHOOK_URL
      ? 'HTTPS Mail Webhook (Port 443)'
      : env.SMTP.USER && env.SMTP.PASS
      ? `SMTP Mailer (${env.SMTP.USER})`
      : null;

    console.log(
      mailTransportLabel
        ? `📧 Email Transport: Đã cấu hình ${mailTransportLabel}`
        : `⚠️ Email Transport: Chưa cấu hình BREVO_API_KEY / RESEND_API_KEY / SMTP_USER (OTP sẽ chỉ in ra console)`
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
