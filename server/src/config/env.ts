import crypto from 'crypto';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

const ephemeralJwtSecrets: Record<string, string> = {};

function resolveEnvPath(): string | undefined {
  const candidates = [
    path.resolve(__dirname, '../../.env'),
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), 'server/.env'),
  ];
  return candidates.find((candidate) => fs.existsSync(candidate));
}

function loadEnvFromFile(): string | undefined {
  const envPath = resolveEnvPath();
  if (envPath) {
    dotenv.config({ path: envPath, override: true });
  } else {
    console.warn('[Env Warning] Không tìm thấy file .env trong thư mục server.');
  }
  return envPath;
}

function parsePositiveInt(value: string | undefined, fallback: number): number {
  const parsed = parseInt((value || '').trim(), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function resolveJwtSecret(envKey: 'JWT_ACCESS_SECRET' | 'JWT_REFRESH_SECRET', nodeEnv: string): string {
  const raw = (process.env[envKey] || '').trim();
  const isPlaceholder =
    !raw ||
    raw.length < 32 ||
    raw.startsWith('CHANGE_ME') ||
    raw === 'smilecare_access_secret_2026' ||
    raw === 'smilecare_refresh_secret_2026';

  if (!isPlaceholder) {
    return raw;
  }

  if (nodeEnv === 'production') {
    throw new Error(
      `[Security Fatal] Biến môi trường ${envKey} chưa được cấu hình hoặc quá yếu (tối thiểu 32 ký tự).`
    );
  }

  if (!ephemeralJwtSecrets[envKey]) {
    console.warn(
      `[Security Warning] ${envKey} chưa đạt chuẩn (>= 32 ký tự). Hệ thống đang dùng khóa ngẫu nhiên tạm thời cho phiên dev.`
    );
    ephemeralJwtSecrets[envKey] = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralJwtSecrets[envKey];
}

function parseOptionalBool(value: string | undefined): boolean | undefined {
  if (value === undefined) return undefined;
  const normalized = value.trim().toLowerCase();
  if (!normalized) return undefined;
  if (['true', '1', 'yes', 'on', 'require'].includes(normalized)) return true;
  if (['false', '0', 'no', 'off', 'disable'].includes(normalized)) return false;
  return undefined;
}

function readEnvValues() {
  const nodeEnv = (process.env.NODE_ENV || 'development').trim();
  const dbHost = (process.env.DB_HOST || '127.0.0.1').trim();
  const explicitDbSsl = parseOptionalBool(process.env.DB_SSL);
  const isLocalHost = dbHost === '127.0.0.1' || dbHost === 'localhost' || dbHost === '::1';
  const dbSslEnabled = explicitDbSsl !== undefined ? explicitDbSsl : !isLocalHost || nodeEnv === 'production';
  const dbSslCa = (process.env.DB_SSL_CA || '').trim();
  const explicitRejectUnauthorized = parseOptionalBool(process.env.DB_SSL_REJECT_UNAUTHORIZED);
  const dbSslRejectUnauthorized =
    explicitRejectUnauthorized !== undefined ? explicitRejectUnauthorized : Boolean(dbSslCa);

  return {
    PORT: parsePositiveInt(process.env.PORT, 5000),
    NODE_ENV: nodeEnv,
    DB: {
      HOST: dbHost,
      PORT: parsePositiveInt(process.env.DB_PORT, 3306),
      USER: (process.env.DB_USER || 'root').trim(),
      PASSWORD: process.env.DB_PASSWORD ?? '',
      NAME: (process.env.DB_NAME || 'smilecare_db').trim(),
      SSL: dbSslEnabled,
      SSL_CA: dbSslCa,
      SSL_REJECT_UNAUTHORIZED: dbSslRejectUnauthorized,
    },
    JWT: {
      ACCESS_SECRET: resolveJwtSecret('JWT_ACCESS_SECRET', nodeEnv),
      ACCESS_EXPIRES_IN: (process.env.JWT_ACCESS_EXPIRES_IN || '1d').trim(),
      REFRESH_SECRET: resolveJwtSecret('JWT_REFRESH_SECRET', nodeEnv),
      REFRESH_EXPIRES_IN: (process.env.JWT_REFRESH_EXPIRES_IN || '7d').trim(),
    },
    ACTIVATION_EXPIRES_HOURS: parsePositiveInt(process.env.ACTIVATION_EXPIRES_HOURS, 48),
    FRONTEND_URL: (process.env.FRONTEND_URL || 'http://localhost:5173').trim(),
    SMTP: {
      SERVICE: (process.env.SMTP_SERVICE || 'gmail').trim(),
      HOST: (process.env.SMTP_HOST || 'smtp.gmail.com').trim(),
      PORT: parsePositiveInt(process.env.SMTP_PORT, 587),
      USER: (process.env.SMTP_USER || process.env.EMAIL_USER || '').trim(),
      PASS: (process.env.SMTP_PASS || process.env.EMAIL_PASS || '').trim(),
      FROM: (process.env.SMTP_FROM || 'SmileCare Dental Clinic <no-reply@smilecare.vn>').trim(),
      RESEND_API_KEY: (process.env.RESEND_API_KEY || '').trim(),
      BREVO_API_KEY: (process.env.BREVO_API_KEY || '').trim(),
      WEBHOOK_URL: (process.env.MAIL_WEBHOOK_URL || '').trim(),
    },
    OTP_EXPIRES_MINUTES: parsePositiveInt(process.env.OTP_EXPIRES_MINUTES, 10),
  };
}

loadEnvFromFile();

export const env = readEnvValues();

/**
 * Đọc lại file .env (hữu ích khi file .env được cập nhật trong lúc tsx watch đang chạy)
 */
export function reloadEnv(): typeof env {
  loadEnvFromFile();
  const fresh = readEnvValues();
  env.PORT = fresh.PORT;
  env.NODE_ENV = fresh.NODE_ENV;
  Object.assign(env.DB, fresh.DB);
  Object.assign(env.JWT, fresh.JWT);
  env.ACTIVATION_EXPIRES_HOURS = fresh.ACTIVATION_EXPIRES_HOURS;
  env.FRONTEND_URL = fresh.FRONTEND_URL;
  Object.assign(env.SMTP, fresh.SMTP);
  env.OTP_EXPIRES_MINUTES = fresh.OTP_EXPIRES_MINUTES;
  return env;
}
