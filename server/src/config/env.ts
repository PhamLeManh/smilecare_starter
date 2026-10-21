import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const env = {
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
};
