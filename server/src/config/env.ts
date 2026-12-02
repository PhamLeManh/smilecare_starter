import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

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

function readEnvValues() {
  return {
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
      SERVICE: (process.env.SMTP_SERVICE || 'gmail').trim(),
      HOST: (process.env.SMTP_HOST || 'smtp.gmail.com').trim(),
      PORT: parseInt(process.env.SMTP_PORT || '587', 10),
      USER: (process.env.SMTP_USER || process.env.EMAIL_USER || '').trim(),
      PASS: (process.env.SMTP_PASS || process.env.EMAIL_PASS || '').trim(),
      FROM: (process.env.SMTP_FROM || 'SmileCare Dental Clinic <no-reply@smilecare.vn>').trim(),
    },
    OTP_EXPIRES_MINUTES: parseInt(process.env.OTP_EXPIRES_MINUTES || '10', 10),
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
