"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateQueueStatusSchema = exports.checkInSchema = exports.rescheduleAppointmentSchema = exports.updateAppointmentStatusSchema = exports.bookAppointmentSchema = exports.getAvailableSlotsSchema = void 0;
const zod_1 = require("zod");
exports.getAvailableSlotsSchema = zod_1.z.object({
    dentistId: zod_1.z.coerce.number().positive('ID Bác sĩ không hợp lệ'),
    date: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày phải theo định dạng YYYY-MM-DD'),
    serviceId: zod_1.z.coerce.number().positive('ID Dịch vụ không hợp lệ').optional(),
});
exports.bookAppointmentSchema = zod_1.z.object({
    dentistId: zod_1.z.number().positive('Vui lòng chọn bác sĩ khám'),
    serviceId: zod_1.z.number().positive('Vui lòng chọn dịch vụ'),
    appointmentDate: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày khám phải theo định dạng YYYY-MM-DD'),
    startTime: zod_1.z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)(:([0-5]\d))?$/, 'Giờ bắt đầu phải theo định dạng HH:mm'),
    bookingNotes: zod_1.z.string().max(500, 'Ghi chú tối đa 500 ký tự').optional(),
    // Dành cho Lễ tân khi đặt hộ cho bệnh nhân
    patientId: zod_1.z.number().positive().optional(),
    // Nếu là bệnh nhân mới chưa có hồ sơ khi lễ tân tiếp nhận qua quầy / điện thoại
    newPatient: zod_1.z
        .object({
        fullName: zod_1.z.string().min(2, 'Họ tên tối thiểu 2 ký tự'),
        phone: zod_1.z.string().regex(/^[0-9]{9,11}$/, 'Số điện thoại không đúng định dạng'),
        gender: zod_1.z.enum(['MALE', 'FEMALE', 'OTHER']).default('OTHER'),
        dob: zod_1.z.string().optional(),
        address: zod_1.z.string().optional(),
    })
        .optional(),
});
exports.updateAppointmentStatusSchema = zod_1.z.object({
    status: zod_1.z.enum(['CONFIRMED', 'CANCELLED', 'NO_SHOW']),
    reason: zod_1.z.string().max(255).optional(),
});
exports.rescheduleAppointmentSchema = zod_1.z.object({
    appointmentDate: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày hẹn mới phải theo định dạng YYYY-MM-DD'),
    startTime: zod_1.z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)(:([0-5]\d))?$/, 'Giờ bắt đầu phải theo định dạng HH:mm'),
    reason: zod_1.z.string().max(255).optional(),
});
exports.checkInSchema = zod_1.z.object({
    appointmentId: zod_1.z.number().positive().optional(),
    patientId: zod_1.z.number().positive().optional(),
    dentistId: zod_1.z.number().positive().optional(),
    roomNumber: zod_1.z.string().max(20).optional(),
});
exports.updateQueueStatusSchema = zod_1.z.object({
    roomNumber: zod_1.z.string().max(20).optional(),
    notes: zod_1.z.string().max(255).optional(),
});
