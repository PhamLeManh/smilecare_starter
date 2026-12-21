import fs from 'fs';
import path from 'path';
import nodemailer, { Transporter } from 'nodemailer';
import { env, reloadEnv } from '../config/env';

export interface EmailAttachmentInput {
  filename: string;
  content: Buffer;
  cid?: string;
}

export interface MailSendResult {
  sent: boolean;
  mode: 'brevo' | 'resend' | 'webhook' | 'smtp' | 'console' | 'failed';
  errorMessage?: string;
}

const ROLE_DISPLAY_NAME: Record<'DENTIST' | 'RECEPTIONIST' | 'ADMIN', string> = {
  DENTIST: 'Bác sĩ Nha khoa',
  RECEPTIONIST: 'Lễ tân phòng khám',
  ADMIN: 'Quản trị viên',
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function extractSenderParts(fromHeader: string, fallbackEmail?: string): { name: string; email: string } {
  const match = fromHeader.match(/^(.*)<([^>]+)>$/);
  if (match) {
    return {
      name: match[1].replace(/["']/g, '').trim() || 'SmileCare Dental Clinic',
      email: match[2].trim(),
    };
  }
  if (fromHeader.includes('@')) {
    return { name: 'SmileCare Dental Clinic', email: fromHeader.trim() };
  }
  return {
    name: 'SmileCare Dental Clinic',
    email: fallbackEmail || 'no-reply@smilecare.vn',
  };
}

export class MailService {
  private transporter: Transporter | null = null;
  private lastConfigKey = '';

  constructor() {
    this.initTransporter();
  }

  private initTransporter() {
    reloadEnv();

    if (env.SMTP.USER && env.SMTP.PASS) {
      const configKey = `${env.SMTP.SERVICE}|${env.SMTP.HOST}|${env.SMTP.PORT}|${env.SMTP.USER}|${env.SMTP.PASS}`;
      if (this.transporter && configKey === this.lastConfigKey) {
        return;
      }

      this.transporter = nodemailer.createTransport({
        service: env.SMTP.SERVICE === 'gmail' ? 'gmail' : undefined,
        host: env.SMTP.SERVICE !== 'gmail' ? env.SMTP.HOST : undefined,
        port: env.SMTP.PORT,
        secure: env.SMTP.PORT === 465,
        connectionTimeout: 8000,
        greetingTimeout: 8000,
        socketTimeout: 10000,
        auth: {
          user: env.SMTP.USER,
          pass: env.SMTP.PASS,
        },
      });
      this.lastConfigKey = configKey;
    } else {
      this.transporter = null;
      this.lastConfigKey = '';
    }
  }

  private loadPaymentQrBuffer(): Buffer | null {
    const candidates = [
      path.resolve(__dirname, '../assets/payment-qr.png'),
      path.resolve(__dirname, '../../src/assets/payment-qr.png'),
      path.resolve(__dirname, '../../../client/public/images/payment-qr.png'),
      path.resolve(__dirname, '../../../client/dist/images/payment-qr.png'),
    ];
    for (const p of candidates) {
      if (fs.existsSync(p)) {
        return fs.readFileSync(p);
      }
    }
    return null;
  }

  private async dispatchViaBrevo(
    toEmail: string,
    subject: string,
    html: string,
    attachments?: EmailAttachmentInput[]
  ): Promise<MailSendResult> {
    const sender = extractSenderParts(env.SMTP.FROM, env.SMTP.USER);
    const senderEmail = env.SMTP.USER && sender.email === 'no-reply@smilecare.vn' ? env.SMTP.USER : sender.email;
    const payload: Record<string, any> = {
      sender: { name: sender.name, email: senderEmail },
      to: [{ email: toEmail }],
      subject,
      htmlContent: html,
    };
    if (attachments && attachments.length > 0) {
      payload.attachment = attachments.map((att) => ({
        name: att.filename,
        content: att.content.toString('base64'),
      }));
    }

    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': env.SMTP.BREVO_API_KEY,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      const errText = await response.text().catch(() => response.statusText);
      throw new Error(`Brevo API (${response.status}): ${errText}`);
    }
    console.log(`[MailService] Đã gửi email qua Brevo HTTPS API tới ${toEmail}`);
    return { sent: true, mode: 'brevo' };
  }

  private async dispatchViaResend(
    toEmail: string,
    subject: string,
    html: string,
    attachments?: EmailAttachmentInput[]
  ): Promise<MailSendResult> {
    const fromValue = env.SMTP.FROM.includes('no-reply@smilecare.vn')
      ? 'SmileCare <onboarding@resend.dev>'
      : env.SMTP.FROM;
    const payload: Record<string, any> = {
      from: fromValue,
      to: [toEmail],
      subject,
      html,
    };
    if (attachments && attachments.length > 0) {
      payload.attachments = attachments.map((att) => ({
        filename: att.filename,
        content: att.content.toString('base64'),
        ...(att.cid ? { content_id: att.cid } : {}),
      }));
    }

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.SMTP.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      const errText = await response.text().catch(() => response.statusText);
      throw new Error(`Resend API (${response.status}): ${errText}`);
    }
    console.log(`[MailService] Đã gửi email qua Resend HTTPS API tới ${toEmail}`);
    return { sent: true, mode: 'resend' };
  }

  private async dispatchViaWebhook(toEmail: string, subject: string, html: string): Promise<MailSendResult> {
    const response = await fetch(env.SMTP.WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: toEmail,
        subject,
        html,
        from: env.SMTP.FROM,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      const errText = await response.text().catch(() => response.statusText);
      throw new Error(`Mail Webhook (${response.status}): ${errText}`);
    }
    console.log(`[MailService] Đã gửi email qua Mail Webhook tới ${toEmail}`);
    return { sent: true, mode: 'webhook' };
  }

  private async dispatchEmail(
    toEmail: string,
    subject: string,
    html: string,
    fallbackNote: string,
    attachments?: EmailAttachmentInput[]
  ): Promise<MailSendResult> {
    this.initTransporter();

    // 1. Ưu tiên HTTPS API (Port 443 - không bị Render Free chặn)
    if (env.SMTP.BREVO_API_KEY) {
      try {
        return await this.dispatchViaBrevo(toEmail, subject, html, attachments);
      } catch (error: any) {
        console.error('[MailService Brevo Error]:', error.message);
        if (!this.transporter) {
          return { sent: false, mode: 'failed', errorMessage: error.message };
        }
      }
    }

    if (env.SMTP.RESEND_API_KEY) {
      try {
        return await this.dispatchViaResend(toEmail, subject, html, attachments);
      } catch (error: any) {
        console.error('[MailService Resend Error]:', error.message);
        if (!this.transporter) {
          return { sent: false, mode: 'failed', errorMessage: error.message };
        }
      }
    }

    if (env.SMTP.WEBHOOK_URL) {
      try {
        return await this.dispatchViaWebhook(toEmail, subject, html);
      } catch (error: any) {
        console.error('[MailService Webhook Error]:', error.message);
        if (!this.transporter) {
          return { sent: false, mode: 'failed', errorMessage: error.message };
        }
      }
    }

    // 2. Fallback qua SMTP (cổng 587/465 với timeout ngắn 8-10s để không treo HTTP)
    if (!this.transporter) {
      console.log(`[MailService] Chưa cấu hình kênh gửi email (BREVO_API_KEY / RESEND_API_KEY / SMTP_USER). ${fallbackNote}`);
      return { sent: false, mode: 'console', errorMessage: 'Chưa cấu hình kênh gửi email' };
    }

    try {
      await this.transporter.sendMail({
        from: env.SMTP.FROM,
        to: toEmail,
        subject,
        html,
        ...(attachments && attachments.length > 0
          ? {
              attachments: attachments.map((att) => ({
                filename: att.filename,
                content: att.content,
                ...(att.cid ? { cid: att.cid } : {}),
              })),
            }
          : {}),
      });
      console.log(`[MailService] Đã gửi email thành công tới ${toEmail}`);
      return { sent: true, mode: 'smtp' };
    } catch (error: any) {
      console.error(`[MailService Error] Không thể gửi email qua SMTP:`, error.message);
      console.log(`[MailService Fallback] ${fallbackNote}`);
      return { sent: false, mode: 'failed', errorMessage: error.message };
    }
  }

  /**
   * Gửi mã OTP xác nhận đăng ký tài khoản bệnh nhân qua Gmail
   */
  async sendRegistrationOtp(toEmail: string, fullName: string, otp: string): Promise<MailSendResult> {
    const safeName = escapeHtml(fullName);
    const subject = `[SmileCare] Mã xác nhận đăng ký tài khoản: ${otp}`;
    const html = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 580px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.05);">
        <div style="background: linear-gradient(135deg, #0d9488 0%, #0284c7 100%); padding: 28px 24px; text-align: center; color: #ffffff;">
          <h1 style="margin: 0; font-size: 24px; font-weight: 800; letter-spacing: -0.5px;">🦷 Nha Khoa SmileCare</h1>
          <p style="margin: 6px 0 0 0; font-size: 14px; opacity: 0.9;">Xác nhận đăng ký tài khoản bệnh nhân</p>
        </div>
        
        <div style="padding: 32px 28px; color: #1e293b;">
          <p style="font-size: 16px; margin-top: 0;">Xin chào <strong>${safeName}</strong>,</p>
          <p style="font-size: 14px; line-height: 1.6; color: #475569;">
            Cảm ơn bạn đã lựa chọn Nha Khoa SmileCare. Để hoàn tất việc kích hoạt tài khoản bệnh nhân, vui lòng sử dụng mã OTP gồm 6 chữ số dưới đây:
          </p>
          
          <div style="margin: 28px 0; text-align: center;">
            <div style="display: inline-block; background-color: #f0fdfa; border: 2px dashed #0d9488; border-radius: 12px; padding: 16px 36px;">
              <span style="font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #0d9488; font-family: monospace;">${otp}</span>
            </div>
            <p style="margin: 8px 0 0 0; font-size: 12px; color: #64748b;">
              ⏱️ Mã có hiệu lực trong vòng <strong>${env.OTP_EXPIRES_MINUTES} phút</strong>.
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
    console.log(`[OTP CODE]  👉 Mã OTP: ${otp} (Thời hạn ${env.OTP_EXPIRES_MINUTES} phút)`);
    console.log(`======================================================\n`);

    const result = await this.dispatchEmail(toEmail, subject, html, `Sử dụng mã OTP từ console: ${otp}`);
    return result;
  }

  /**
   * Gửi liên kết kích hoạt tài khoản cho Bác sĩ / Lễ tân / Quản trị viên qua Gmail
   */
  async sendStaffActivationEmail(params: {
    toEmail: string;
    fullName: string;
    role: 'DENTIST' | 'RECEPTIONIST' | 'ADMIN';
    employeeCode: string;
    activationLink: string;
    token: string;
    expiresHours: number;
  }): Promise<MailSendResult> {
    const safeName = escapeHtml(params.fullName);
    const safeCode = escapeHtml(params.employeeCode);
    const safeRoleLabel = ROLE_DISPLAY_NAME[params.role] || params.role;
    const safeLink = escapeHtml(params.activationLink);
    const safeToken = escapeHtml(params.token);
    const subject = `[SmileCare] Kích hoạt tài khoản ${safeRoleLabel} (${safeCode})`;

    const html = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.05);">
        <div style="background: linear-gradient(135deg, #0d9488 0%, #0284c7 100%); padding: 28px 24px; text-align: center; color: #ffffff;">
          <h1 style="margin: 0; font-size: 24px; font-weight: 800; letter-spacing: -0.5px;">🦷 Nha Khoa SmileCare</h1>
          <p style="margin: 6px 0 0 0; font-size: 14px; opacity: 0.92;">Lời mời kích hoạt tài khoản nhân sự nội bộ</p>
        </div>

        <div style="padding: 32px 28px; color: #1e293b;">
          <p style="font-size: 16px; margin-top: 0;">Xin chào <strong>${safeName}</strong>,</p>
          <p style="font-size: 14px; line-height: 1.6; color: #475569;">
            Quản trị viên hệ thống Nha Khoa SmileCare đã cấp cho bạn tài khoản truy cập cổng nghiệp vụ với thông tin sau:
          </p>

          <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px 18px; margin: 18px 0; font-size: 14px;">
            <div style="margin-bottom: 6px;"><strong>Vai trò:</strong> ${safeRoleLabel}</div>
            <div style="margin-bottom: 6px;"><strong>Mã nhân viên:</strong> ${safeCode}</div>
            <div><strong>Email đăng nhập:</strong> ${escapeHtml(params.toEmail)}</div>
          </div>

          <p style="font-size: 14px; line-height: 1.6; color: #475569;">
            Vui lòng nhấn vào nút bên dưới để kích hoạt tài khoản và tự thiết lập mật khẩu đăng nhập:
          </p>

          <div style="margin: 26px 0; text-align: center;">
            <a
              href="${safeLink}"
              target="_blank"
              rel="noopener noreferrer"
              style="display: inline-block; background: linear-gradient(135deg, #0d9488 0%, #0284c7 100%); color: #ffffff; text-decoration: none; font-weight: 700; font-size: 15px; padding: 14px 28px; border-radius: 10px;"
            >
              Kích Hoạt Tài Khoản Ngay
            </a>
            <p style="margin: 10px 0 0 0; font-size: 12px; color: #64748b;">
              ⏱️ Liên kết có hiệu lực trong vòng <strong>${params.expiresHours} giờ</strong>.
            </p>
          </div>

          <div style="background-color: #f0fdfa; border: 1px solid #99f6e4; border-radius: 8px; padding: 12px 14px; margin-bottom: 18px; font-size: 12px; color: #0f766e;">
            <div style="font-weight: 700; margin-bottom: 4px;">Nếu nút trên không hoạt động, hãy sao chép liên kết sau vào trình duyệt:</div>
            <div style="word-break: break-all; color: #0369a1;">${safeLink}</div>
            <div style="margin-top: 8px; font-weight: 700;">Hoặc nhập mã kích hoạt thủ công:</div>
            <div style="word-break: break-all; font-family: monospace; color: #0f172a;">${safeToken}</div>
          </div>

          <div style="background-color: #fff7ed; border-left: 4px solid #f97316; padding: 12px 16px; border-radius: 4px; font-size: 13px; color: #9a3412;">
            ⚠️ <strong>Bảo mật:</strong> Không chuyển tiếp email hoặc chia sẻ liên kết kích hoạt này cho người khác.
          </div>
        </div>

        <div style="background-color: #f8fafc; padding: 18px 24px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 12px; color: #94a3b8;">
          <p style="margin: 0 0 4px 0;">Hotline hỗ trợ nội bộ: <strong>1900 6868</strong> • Email: hotro@smilecare.vn</p>
          <p style="margin: 0;">Hệ thống Nha Khoa Kỹ Thuật Số SmileCare • 123 Nguyễn Huệ, Q.1, TP.HCM</p>
        </div>
      </div>
    `;

    console.log(`\n======================================================`);
    console.log(`[STAFF ACTIVATION EMAIL] 📩 Gửi link kích hoạt tới: ${params.toEmail}`);
    console.log(`[ACTIVATION LINK] 🔗 ${params.activationLink} (Hiệu lực ${params.expiresHours} giờ)`);
    console.log(`======================================================\n`);

    return this.dispatchEmail(
      params.toEmail,
      subject,
      html,
      `Sử dụng liên kết kích hoạt từ console: ${params.activationLink}`
    );
  }

  /**
   * Gửi thông báo lịch hẹn / tái khám tới Gmail bệnh nhân (khi bác sĩ hoặc lễ tân đặt/dời/xác nhận/hủy lịch)
   */
  async sendAppointmentNotificationEmail(params: {
    toEmail: string;
    patientName: string;
    eventType: 'CREATED' | 'RESCHEDULED' | 'CONFIRMED' | 'CANCELLED';
    appointmentCode: string;
    appointmentDate: string;
    startTime: string;
    endTime?: string;
    dentistName: string;
    dentistSpecialty?: string;
    roomNumber?: string;
    serviceName: string;
    scheduledByLabel: string;
    notes?: string;
  }): Promise<MailSendResult> {
    const safePatient = escapeHtml(params.patientName);
    const safeCode = escapeHtml(params.appointmentCode);
    const safeDate = escapeHtml(params.appointmentDate);
    const safeTime = escapeHtml(
      params.endTime ? `${params.startTime} - ${params.endTime}` : params.startTime
    );
    const safeDentist = escapeHtml(params.dentistName);
    const safeSpecialty = params.dentistSpecialty ? escapeHtml(params.dentistSpecialty) : '';
    const safeRoom = params.roomNumber ? escapeHtml(params.roomNumber) : '';
    const safeService = escapeHtml(params.serviceName);
    const safeActor = escapeHtml(params.scheduledByLabel);
    const safeNotes = params.notes ? escapeHtml(params.notes) : '';

    const metaByEvent: Record<
      'CREATED' | 'RESCHEDULED' | 'CONFIRMED' | 'CANCELLED',
      { title: string; subtitle: string; badgeColor: string; subjectPrefix: string }
    > = {
      CREATED: {
        title: 'Thông Báo Lịch Hẹn Khám Mới',
        subtitle: `${safeActor} đã đặt lịch hẹn khám cho bạn tại Nha Khoa SmileCare.`,
        badgeColor: '#0d9488',
        subjectPrefix: 'Lịch hẹn mới',
      },
      RESCHEDULED: {
        title: 'Thông Báo Thay Đổi Thời Gian Lịch Hẹn',
        subtitle: `${safeActor} đã cập nhật lại ngày/giờ cho lịch hẹn của bạn.`,
        badgeColor: '#0284c7',
        subjectPrefix: 'Cập nhật lịch hẹn',
      },
      CONFIRMED: {
        title: 'Xác Nhận Lịch Hẹn Khám',
        subtitle: `${safeActor} đã xác nhận lịch hẹn khám của bạn.`,
        badgeColor: '#10b981',
        subjectPrefix: 'Xác nhận lịch hẹn',
      },
      CANCELLED: {
        title: 'Thông Báo Hủy Lịch Hẹn',
        subtitle: `${safeActor} đã cập nhật hủy lịch hẹn sau.`,
        badgeColor: '#dc2626',
        subjectPrefix: 'Hủy lịch hẹn',
      },
    };

    const meta = metaByEvent[params.eventType];
    const subject = `[SmileCare] ${meta.subjectPrefix}: ${params.appointmentDate} (${params.startTime}) - ${params.appointmentCode}`;

    const html = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.05);">
        <div style="background: linear-gradient(135deg, #0d9488 0%, #0284c7 100%); padding: 26px 24px; text-align: center; color: #ffffff;">
          <h1 style="margin: 0; font-size: 22px; font-weight: 800;">🦷 Nha Khoa SmileCare</h1>
          <p style="margin: 6px 0 0 0; font-size: 14px; opacity: 0.92;">${meta.title}</p>
        </div>

        <div style="padding: 28px; color: #1e293b;">
          <p style="font-size: 15px; margin-top: 0;">Xin chào <strong>${safePatient}</strong>,</p>
          <p style="font-size: 14px; line-height: 1.6; color: #475569;">${meta.subtitle}</p>

          <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid ${meta.badgeColor}; border-radius: 8px; padding: 16px 18px; margin: 18px 0; font-size: 14px; line-height: 1.7;">
            <div><strong>Mã lịch hẹn:</strong> <span style="color: ${meta.badgeColor}; font-weight: 800;">${safeCode}</span></div>
            <div><strong>Ngày khám:</strong> ${safeDate}</div>
            <div><strong>Khung giờ:</strong> ${safeTime}</div>
            <div><strong>Dịch vụ:</strong> ${safeService}</div>
            <div><strong>Bác sĩ phụ trách:</strong> ${safeDentist}${safeSpecialty ? ` (${safeSpecialty})` : ''}</div>
            ${safeRoom ? `<div><strong>Phòng khám:</strong> ${safeRoom}</div>` : ''}
            ${safeNotes ? `<div><strong>Ghi chú / Dặn dò:</strong> ${safeNotes}</div>` : ''}
          </div>

          <p style="font-size: 13px; color: #64748b; line-height: 1.6; margin-bottom: 0;">
            Vui lòng có mặt trước giờ hẹn khoảng <strong>10–15 phút</strong> để làm thủ tục tiếp đón. Nếu cần thay đổi lịch, bạn có thể đăng nhập cổng bệnh nhân hoặc liên hệ hotline <strong>1900 6868</strong>.
          </p>
        </div>

        <div style="background-color: #f8fafc; padding: 16px 24px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 12px; color: #94a3b8;">
          <p style="margin: 0 0 4px 0;">Hotline CSKH: <strong>1900 6868</strong> • Email: hotro@smilecare.vn</p>
          <p style="margin: 0;">Hệ thống Nha Khoa Kỹ Thuật Số SmileCare • 123 Nguyễn Huệ, Q.1, TP.HCM</p>
        </div>
      </div>
    `;

    console.log(
      `[APPOINTMENT EMAIL] 📩 (${params.eventType}) tới ${params.toEmail} | Mã: ${params.appointmentCode} | ${params.appointmentDate} ${params.startTime}`
    );

    return this.dispatchEmail(
      params.toEmail,
      subject,
      html,
      `Thông báo lịch hẹn ${params.appointmentCode} (${params.appointmentDate} ${params.startTime}) cho ${params.toEmail}`
    );
  }

  /**
   * Gửi hóa đơn thanh toán kèm ảnh VietQR tới Gmail bệnh nhân
   */
  async sendInvoiceEmail(params: {
    toEmail: string;
    patientName: string;
    patientCode?: string;
    invoiceNumber: string;
    dentistName?: string;
    diagnosis?: string;
    subtotal: number;
    discountAmount: number;
    totalAmount: number;
    paidAmount: number;
    status: string;
    items: Array<{
      description: string;
      toothCode?: string | null;
      toothSurface?: string | null;
      quantity: number;
      unitPrice: number;
      totalAmount: number;
    }>;
  }): Promise<MailSendResult> {
    const safePatient = escapeHtml(params.patientName || 'Quý khách');
    const safeCode = escapeHtml(params.invoiceNumber);
    const safePatientCode = params.patientCode ? escapeHtml(params.patientCode) : '';
    const safeDentist = params.dentistName ? escapeHtml(params.dentistName) : '';
    const safeDiagnosis = params.diagnosis ? escapeHtml(params.diagnosis) : '';
    const remaining = Math.max(0, Number(params.totalAmount || 0) - Number(params.paidAmount || 0));
    const fmtVnd = (n: number) => `${new Intl.NumberFormat('vi-VN').format(Math.round(Number(n || 0)))} đ`;

    const isPaid = params.status === 'PAID' || remaining <= 0;
    const subject = isPaid
      ? `[SmileCare] Xác nhận đã thanh toán hóa đơn ${params.invoiceNumber}`
      : `[SmileCare] Hóa đơn thanh toán #${params.invoiceNumber} (${fmtVnd(remaining)})`;

    const qrBuffer = this.loadPaymentQrBuffer();
    const publicQrUrl = `${env.FRONTEND_URL.replace(/\/$/, '')}/images/payment-qr.png`;
    // Khi gửi qua Brevo HTTPS API, ưu tiên URL công khai nếu có https; SMTP / Resend dùng inline CID
    const usePublicQrImg = Boolean(env.SMTP.BREVO_API_KEY && publicQrUrl.startsWith('https://'));
    const qrImgSrc = usePublicQrImg ? publicQrUrl : 'cid:smilecare-vietqr';

    const itemsRowsHtml = params.items
      .map((item, idx) => {
        const toothLabel = item.toothCode
          ? ` (Răng ${escapeHtml(String(item.toothCode))}${item.toothSurface ? ` - ${escapeHtml(String(item.toothSurface))}` : ''})`
          : '';
        return `
          <tr>
            <td style="padding: 8px 10px; border-bottom: 1px solid #e2e8f0;">${idx + 1}. ${escapeHtml(item.description)}${toothLabel}</td>
            <td style="padding: 8px 10px; border-bottom: 1px solid #e2e8f0; text-align: center;">${item.quantity}</td>
            <td style="padding: 8px 10px; border-bottom: 1px solid #e2e8f0; text-align: right; font-weight: 600;">${fmtVnd(item.totalAmount)}</td>
          </tr>
        `;
      })
      .join('');

    const qrSectionHtml =
      !isPaid && (qrBuffer || publicQrUrl.startsWith('https://'))
        ? `
        <div style="margin: 22px 0; padding: 18px; background-color: #f0fdfa; border: 1.5px dashed #0d9488; border-radius: 12px; text-align: center;">
          <div style="font-size: 15px; font-weight: 800; color: #0f766e; margin-bottom: 6px;">
            QUÉT MÃ VIETQR ĐỂ THANH TOÁN NHANH
          </div>
          <p style="font-size: 13px; color: #475569; margin: 0 0 12px 0;">
            Số tiền cần thanh toán: <strong style="color: #0d9488; font-size: 16px;">${fmtVnd(remaining)}</strong><br/>
            Nội dung chuyển khoản: <strong style="color: #0f172a;">${safeCode}</strong>
          </p>
          <img src="${qrImgSrc}" alt="VietQR Thanh toán SmileCare" style="width: 240px; max-width: 100%; border-radius: 10px; border: 1px solid #cbd5e1; background: #ffffff; padding: 6px;" />
          <p style="font-size: 12px; color: #64748b; margin: 10px 0 0 0;">
            Ảnh mã QR cũng được đính kèm trong email này để bạn lưu lại hoặc quét trên ứng dụng ngân hàng.
          </p>
        </div>`
        : '';

    const html = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 620px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.05);">
        <div style="background: linear-gradient(135deg, #0d9488 0%, #0284c7 100%); padding: 26px 24px; text-align: center; color: #ffffff;">
          <h1 style="margin: 0; font-size: 22px; font-weight: 800;">🦷 Nha Khoa SmileCare</h1>
          <p style="margin: 6px 0 0 0; font-size: 14px; opacity: 0.92;">
            ${isPaid ? 'Biên Nhận Thanh Toán Hóa Đơn' : 'Thông Báo Hóa Đơn & Hướng Dẫn Thanh Toán'}
          </p>
        </div>

        <div style="padding: 28px; color: #1e293b;">
          <p style="font-size: 15px; margin-top: 0;">Xin chào <strong>${safePatient}</strong>${safePatientCode ? ` (${safePatientCode})` : ''},</p>
          <p style="font-size: 14px; line-height: 1.6; color: #475569;">
            ${
              isPaid
                ? `Phòng khám SmileCare xác nhận đã nhận đủ thanh toán cho hóa đơn <strong>${safeCode}</strong>.`
                : `Bác sĩ đã hoàn tất buổi khám và lập hóa đơn chi phí điều trị của bạn tại Nha Khoa SmileCare:`
            }
          </p>

          <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 16px; margin: 16px 0; font-size: 13px; line-height: 1.7;">
            <div><strong>Mã hóa đơn:</strong> <span style="color: #0d9488; font-weight: 800;">${safeCode}</span></div>
            ${safeDentist ? `<div><strong>Bác sĩ điều trị:</strong> ${safeDentist}</div>` : ''}
            ${safeDiagnosis ? `<div><strong>Chẩn đoán:</strong> ${safeDiagnosis}</div>` : ''}
          </div>

          <table style="width: 100%; border-collapse: collapse; font-size: 13px; margin: 16px 0;">
            <thead>
              <tr style="background: #f1f5f9; color: #334155;">
                <th style="padding: 8px 10px; text-align: left;">Dịch vụ / Thủ thuật</th>
                <th style="padding: 8px 10px; text-align: center;">SL</th>
                <th style="padding: 8px 10px; text-align: right;">Thành tiền</th>
              </tr>
            </thead>
            <tbody>
              ${itemsRowsHtml}
            </tbody>
          </table>

          <div style="text-align: right; font-size: 14px; line-height: 1.8; border-top: 2px solid #e2e8f0; padding-top: 10px;">
            <div>Tạm tính: <strong>${fmtVnd(params.subtotal)}</strong></div>
            ${params.discountAmount > 0 ? `<div style="color: #10b981;">Giảm giá: -${fmtVnd(params.discountAmount)}</div>` : ''}
            <div>Tổng cộng: <strong style="font-size: 16px; color: #0f172a;">${fmtVnd(params.totalAmount)}</strong></div>
            ${params.paidAmount > 0 ? `<div>Đã thanh toán: <strong style="color: #10b981;">${fmtVnd(params.paidAmount)}</strong></div>` : ''}
            ${!isPaid ? `<div>Còn lại cần thanh toán: <strong style="font-size: 17px; color: #0d9488;">${fmtVnd(remaining)}</strong></div>` : ''}
          </div>

          ${qrSectionHtml}

          <p style="font-size: 13px; color: #64748b; line-height: 1.6; margin-bottom: 0;">
            Bạn có thể xem lại hóa đơn và lịch sử khám bất kỳ lúc nào tại mục <strong>Hồ Sơ Y Tế → Hóa Đơn</strong> trên website SmileCare, hoặc thanh toán trực tiếp tại quầy lễ tân.
          </p>
        </div>

        <div style="background-color: #f8fafc; padding: 16px 24px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 12px; color: #94a3b8;">
          <p style="margin: 0 0 4px 0;">Hotline CSKH: <strong>1900 6868</strong> • Email: hotro@smilecare.vn</p>
          <p style="margin: 0;">Hệ thống Nha Khoa Kỹ Thuật Số SmileCare • 123 Nguyễn Huệ, Q.1, TP.HCM</p>
        </div>
      </div>
    `;

    console.log(`[INVOICE EMAIL] 📩 Gửi hóa đơn ${params.invoiceNumber} (${fmtVnd(remaining)}) tới ${params.toEmail}`);

    const attachments: EmailAttachmentInput[] = qrBuffer && !isPaid
      ? [{ filename: `vietqr-${params.invoiceNumber}.png`, content: qrBuffer, cid: 'smilecare-vietqr' }]
      : [];

    return this.dispatchEmail(
      params.toEmail,
      subject,
      html,
      `Hóa đơn ${params.invoiceNumber} (${fmtVnd(remaining)}) cho ${params.toEmail}`,
      attachments
    );
  }
}

export const mailService = new MailService();
