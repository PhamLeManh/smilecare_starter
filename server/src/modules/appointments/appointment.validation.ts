import { z } from 'zod';

export const getAvailableSlotsSchema = z.object({
  dentistId: z.coerce.number().positive('ID Bác sĩ không hợp lệ'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày phải theo định dạng YYYY-MM-DD'),
  serviceId: z.coerce.number().positive('ID Dịch vụ không hợp lệ').optional(),
});

export const bookAppointmentSchema = z.object({
  dentistId: z.number().positive('Vui lòng chọn bác sĩ khám'),
  serviceId: z.number().positive('Vui lòng chọn dịch vụ'),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày khám phải theo định dạng YYYY-MM-DD'),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)(:([0-5]\d))?$/, 'Giờ bắt đầu phải theo định dạng HH:mm'),
  bookingNotes: z.string().max(500, 'Ghi chú tối đa 500 ký tự').optional(),
  // Dành cho Lễ tân khi đặt hộ cho bệnh nhân
  patientId: z.number().positive().optional(),
  // Nếu là bệnh nhân mới chưa có hồ sơ khi lễ tân tiếp nhận qua quầy / điện thoại
  newPatient: z
    .object({
      fullName: z.string().min(2, 'Họ tên tối thiểu 2 ký tự'),
      phone: z.string().regex(/^[0-9]{9,11}$/, 'Số điện thoại không đúng định dạng'),
      email: z.string().email('Email không đúng định dạng').optional().or(z.literal('')),
      gender: z.enum(['MALE', 'FEMALE', 'OTHER']).default('OTHER'),
      dob: z.string().optional(),
      address: z.string().optional(),
    })
    .optional(),
});

export const updateAppointmentStatusSchema = z.object({
  status: z.enum(['CONFIRMED', 'CANCELLED', 'NO_SHOW']),
  reason: z.string().max(255).optional(),
});

export const rescheduleAppointmentSchema = z.object({
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày hẹn mới phải theo định dạng YYYY-MM-DD'),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)(:([0-5]\d))?$/, 'Giờ bắt đầu phải theo định dạng HH:mm'),
  reason: z.string().max(255).optional(),
});

export const checkInSchema = z.object({
  appointmentId: z.number().positive().optional(),
  patientId: z.number().positive().optional(),
  dentistId: z.number().positive().optional(),
  roomNumber: z.string().max(20).optional(),
});

export const updateQueueStatusSchema = z.object({
  roomNumber: z.string().max(20).optional(),
  notes: z.string().max(255).optional(),
});
