"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.mailService = exports.MailService = void 0;
const nodemailer_1 = __importDefault(require("nodemailer"));
const env_1 = require("../config/env");
class MailService {
    transporter = null;
    constructor() {
        this.initTransporter();
    }
    initTransporter() {
        if (env_1.env.SMTP.USER && env_1.env.SMTP.PASS) {
            this.transporter = nodemailer_1.default.createTransport({
                service: env_1.env.SMTP.SERVICE === 'gmail' ? 'gmail' : undefined,
                host: env_1.env.SMTP.SERVICE !== 'gmail' ? env_1.env.SMTP.HOST : undefined,
                port: env_1.env.SMTP.PORT,
                secure: env_1.env.SMTP.PORT === 465,
                auth: {
                    user: env_1.env.SMTP.USER,
                    pass: env_1.env.SMTP.PASS,
                },
            });
        }
        else {
            this.transporter = null;
        }
    }
    /**
     * Gửi mã OTP xác nhận đăng ký tài khoản bệnh nhân qua Gmail
     */
    async sendRegistrationOtp(toEmail, fullName, otp) {
        const subject = `[SmileCare] Mã xác nhận đăng ký tài khoản: ${otp}`;
        const html = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 580px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.05);">
        <div style="background: linear-gradient(135deg, #0d9488 0%, #0284c7 100%); padding: 28px 24px; text-align: center; color: #ffffff;">
          <h1 style="margin: 0; font-size: 24px; font-weight: 800; letter-spacing: -0.5px;">🦷 Nha Khoa SmileCare</h1>
          <p style="margin: 6px 0 0 0; font-size: 14px; opacity: 0.9;">Xác nhận đăng ký tài khoản bệnh nhân</p>
        </div>
        
        <div style="padding: 32px 28px; color: #1e293b;">
          <p style="font-size: 16px; margin-top: 0;">Xin chào <strong>${fullName}</strong>,</p>
          <p style="font-size: 14px; line-height: 1.6; color: #475569;">
            Cảm ơn bạn đã lựa chọn Nha Khoa SmileCare. Để hoàn tất việc kích hoạt tài khoản bệnh nhân, vui lòng sử dụng mã OTP gồm 6 chữ số dưới đây:
          </p>
          
          <div style="margin: 28px 0; text-align: center;">
            <div style="display: inline-block; background-color: #f0fdfa; border: 2px dashed #0d9488; border-radius: 12px; padding: 16px 36px;">
              <span style="font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #0d9488; font-family: monospace;">${otp}</span>
            </div>
            <p style="margin: 8px 0 0 0; font-size: 12px; color: #64748b;">
              ⏱️ Mã có hiệu lực trong vòng <strong>${env_1.env.OTP_EXPIRES_MINUTES} phút</strong>.
            </p>
          </div>
          
          <div style="background-color: #fff7ed; border-left: 4px solid #f97316; padding: 12px 16px; border-radius: 4px; font-size: 13px; color: #9a3412; margin-bottom: 24px;">
            ⚠️ <strong>Bảo mật:</strong> Tuyệt đối không chia sẻ mã này cho bất kỳ ai, bao gồm cả nhân viên nha khoa.
          </div>
          
          <p style="font-size: 13px; color: #64748b; line-height: 1.5; margin-bottom: 0;">
            Nếu bạn không yêu cầu đăng ký tài khoản này, vui lòng bỏ qua email hoặc liên hệ hotline phòng khám để được trợ giúp.
          </p>
        </div>
        
        <div style="background-color: #f8fafc; padding: 18px 24px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 12px; color: #94a3b8;">
          <p style="margin: 0 0 4px 0;">Hotline CSKH: <strong>1900 6868</strong> • Email: hotro@smilecare.vn</p>
          <p style="margin: 0;">Hệ thống Nha Khoa Kỹ Thuật Số SmileCare • 123 Nguyễn Huệ, Q.1, TP.HCM</p>
        </div>
      </div>
    `;
        console.log(`\n======================================================`);
        console.log(`[OTP EMAIL] 📩 Gửi mã OTP tới: ${toEmail}`);
        console.log(`[OTP CODE]  👉 Mã OTP: ${otp} (Thời hạn ${env_1.env.OTP_EXPIRES_MINUTES} phút)`);
        console.log(`======================================================\n`);
        if (!this.transporter) {
            console.log(`[MailService] Chưa cấu hình SMTP_USER / SMTP_PASS trong file .env. Đã in mã OTP ra console để test.`);
            return true;
        }
        try {
            await this.transporter.sendMail({
                from: env_1.env.SMTP.FROM,
                to: toEmail,
                subject,
                html,
            });
            console.log(`[MailService] Đã gửi email thành công tới ${toEmail}`);
            return true;
        }
        catch (error) {
            console.error(`[MailService Error] Không thể gửi email qua SMTP:`, error.message);
            // Vẫn in OTP ra console để người dùng không bị kẹt khi test local
            console.log(`[MailService Fallback] Sử dụng mã OTP từ console: ${otp}`);
            return false;
        }
    }
}
exports.MailService = MailService;
exports.mailService = new MailService();
