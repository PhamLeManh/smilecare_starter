import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import fs from 'fs';
import path from 'path';
import { env } from './config/env';
import { pool } from './database/db';
import { errorHandler } from './middlewares/error.middleware';

// ─── Module Routes ────────────────────────────────────────────────────────────
import authRoutes from './modules/auth/auth.routes';
import appointmentRoutes from './modules/appointments/appointment.routes';
import queueRoutes from './modules/appointments/queue.routes';
import patientRoutes from './modules/patients/patient.routes';
import serviceRoutes from './modules/services/service.routes';
import dentistRoutes from './modules/dentists/dentist.routes';
import encounterRoutes from './modules/encounters/encounter.routes';
import odontogramRoutes from './modules/odontograms/odontogram.routes';
import treatmentPlanRoutes from './modules/treatments/treatment-plan.routes';
import invoiceRoutes from './modules/invoices/invoice.routes';

const app: Application = express();

const uploadsDir = path.resolve(__dirname, '../uploads');
fs.mkdirSync(path.join(uploadsDir, 'avatars'), { recursive: true });

// ─── Security & Core Middlewares ──────────────────────────────────────────────
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        'font-src': ["'self'", 'data:', 'https://fonts.gstatic.com'],
        'img-src': ["'self'", 'data:', 'blob:', 'https:'],
        'connect-src': ["'self'", 'https:', 'http:'],
        'upgrade-insecure-requests': env.NODE_ENV === 'production' ? [] : null,
      },
    },
  })
);
app.use(
  cors({
    origin: [env.FRONTEND_URL, 'http://localhost:5173', 'http://localhost:3000'],
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

app.use('/api/uploads', express.static(uploadsDir));
app.use('/uploads', express.static(uploadsDir));

const serverAssetsDir = path.resolve(__dirname, 'assets');
const clientPublicImagesDir = path.resolve(__dirname, '..', '..', 'client', 'public', 'images');
if (fs.existsSync(serverAssetsDir)) {
  app.use('/images', express.static(serverAssetsDir));
}
if (fs.existsSync(clientPublicImagesDir)) {
  app.use('/images', express.static(clientPublicImagesDir));
}

if (env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// ─── Health Check API ─────────────────────────────────────────────────────────
app.get('/health', async (req: Request, res: Response) => {
  let dbConnected = false;
  let dbError: string | undefined;
  try {
    await pool.query('SELECT 1');
    dbConnected = true;
  } catch (err: any) {
    dbError = err?.message || 'Database connection failed';
  }

  res.status(dbConnected ? 200 : 503).json({
    status: dbConnected ? 'healthy' : 'degraded',
    service: 'smilecare-backend',
    version: '1.0.0',
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    database: {
      connected: dbConnected,
      host: env.DB.HOST,
      port: env.DB.PORT,
      name: env.DB.NAME,
      ssl: env.DB.SSL,
      ...(dbError ? { error: dbError } : {}),
    },
    modules: ['auth', 'appointments', 'queue', 'patients', 'services', 'dentists', 'encounters', 'invoices'],
  });
});

// ─── API Routes ───────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/queue', queueRoutes);
app.use('/api/patients', patientRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/dentists', dentistRoutes);
app.use('/api/encounters', encounterRoutes);
app.use('/api/odontograms', odontogramRoutes);
app.use('/api/treatment-plans', treatmentPlanRoutes);
app.use('/api/invoices', invoiceRoutes);

// ─── Serve Static Frontend (client/dist) ──────────────────────────────────────
const clientDist = path.resolve(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));

  // SPA fallback: mọi GET không phải /api, /uploads, /health → trả index.html
  app.use((req: Request, res: Response, next) => {
    if (
      req.method === 'GET' &&
      !req.path.startsWith('/api') &&
      !req.path.startsWith('/uploads') &&
      req.path !== '/health'
    ) {
      return res.sendFile(path.join(clientDist, 'index.html'));
    }
    next();
  });
} else {
  console.warn(`[Static Warning] Không tìm thấy thư mục client/dist tại: ${clientDist}`);
}

// ─── Catch-all 404 Handler (chỉ cho API) ──────────────────────────────────────
app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: `Đường dẫn [${req.method}] ${req.originalUrl} không tồn tại trên hệ thống SmileCare`,
  });
});

// ─── Global Error Handler ─────────────────────────────────────────────────────
app.use(errorHandler);

export default app;