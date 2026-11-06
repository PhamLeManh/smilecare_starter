"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const morgan_1 = __importDefault(require("morgan"));
const env_1 = require("./config/env");
const error_middleware_1 = require("./middlewares/error.middleware");
// ─── Module Routes ────────────────────────────────────────────────────────────
const auth_routes_1 = __importDefault(require("./modules/auth/auth.routes"));
const appointment_routes_1 = __importDefault(require("./modules/appointments/appointment.routes"));
const queue_routes_1 = __importDefault(require("./modules/appointments/queue.routes"));
const patient_routes_1 = __importDefault(require("./modules/patients/patient.routes"));
const service_routes_1 = __importDefault(require("./modules/services/service.routes"));
const dentist_routes_1 = __importDefault(require("./modules/dentists/dentist.routes"));
const encounter_routes_1 = __importDefault(require("./modules/encounters/encounter.routes"));
const invoice_routes_1 = __importDefault(require("./modules/invoices/invoice.routes"));
const app = (0, express_1.default)();
// ─── Security & Core Middlewares ──────────────────────────────────────────────
app.use((0, helmet_1.default)());
app.use((0, cors_1.default)({
    origin: [env_1.env.FRONTEND_URL, 'http://localhost:5173', 'http://localhost:3000'],
    credentials: true,
}));
app.use(express_1.default.json({ limit: '10mb' }));
app.use(express_1.default.urlencoded({ extended: true }));
if (env_1.env.NODE_ENV !== 'test') {
    app.use((0, morgan_1.default)('dev'));
}
// ─── Health Check API ─────────────────────────────────────────────────────────
app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'healthy',
        service: 'smilecare-backend',
        version: '1.0.0',
        uptimeSeconds: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
        modules: ['auth', 'appointments', 'queue', 'patients', 'services', 'dentists', 'encounters', 'invoices'],
    });
});
// ─── API Routes ───────────────────────────────────────────────────────────────
app.use('/api/auth', auth_routes_1.default);
app.use('/api/appointments', appointment_routes_1.default);
app.use('/api/queue', queue_routes_1.default);
app.use('/api/patients', patient_routes_1.default);
app.use('/api/services', service_routes_1.default);
app.use('/api/dentists', dentist_routes_1.default);
app.use('/api/encounters', encounter_routes_1.default);
app.use('/api/invoices', invoice_routes_1.default);
// ─── Catch-all 404 Handler ────────────────────────────────────────────────────
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: `Đường dẫn [${req.method}] ${req.originalUrl} không tồn tại trên hệ thống SmileCare`,
    });
});
// ─── Global Error Handler ─────────────────────────────────────────────────────
app.use(error_middleware_1.errorHandler);
exports.default = app;
