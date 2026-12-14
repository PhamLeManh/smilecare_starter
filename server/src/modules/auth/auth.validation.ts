import { z } from 'zod';

export const registerPatientSchema = z.object({
  fullName: z.string().min(2, 'Họ và tên tối thiểu 2 ký tự').max(150),
  phone: z.string().regex(/^[0-9]{9,11}$/, 'Số điện thoại không đúng định dạng (9-11 số)'),
  email: z.string().email('Vui lòng nhập địa chỉ Gmail chính xác để nhận mã xác nhận OTP'),
  password: z.string().min(6, 'Mật khẩu phải từ 6 ký tự trở lên'),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']).default('OTHER'),
  dob: z.string().optional(),
  address: z.string().optional(),
});

export const verifyOtpSchema = z.object({
  email: z.string().email('Email không đúng định dạng'),
  otp: z.string().length(6, 'Mã OTP gồm đúng 6 chữ số').regex(/^[0-9]{6}$/, 'Mã OTP chỉ bao gồm chữ số'),
});

export const resendOtpSchema = z.object({
  email: z.string().email('Email không đúng định dạng'),
});

export const loginSchema = z.object({
  identifier: z.string().min(1, 'Vui lòng nhập Email hoặc Số điện thoại'),
  password: z.string().min(1, 'Vui lòng nhập Mật khẩu'),
});

export const inviteStaffSchema = z.object({
  role: z.enum(['RECEPTIONIST', 'DENTIST', 'ADMIN']),
  employeeCode: z.string().min(2, 'Mã nhân viên tối thiểu 2 ký tự').max(30),
  fullName: z.string().min(2, 'Họ và tên tối thiểu 2 ký tự').max(150),
  email: z.string().email('Email công việc không đúng định dạng'),
  phone: z.string().regex(/^[0-9]{9,11}$/, 'Số điện thoại không đúng định dạng').optional().or(z.literal('')),
  specialty: z.string().optional(), // Dành cho bác sĩ
  licenseNumber: z.string().optional(), // Số CCHN
  department: z.string().optional(), // Dành cho nhân sự / lễ tân
});

export const activateAccountSchema = z.object({
  token: z.string().min(10, 'Mã kích hoạt không hợp lệ'),
  password: z.string().min(6, 'Mật khẩu mới phải từ 6 ký tự trở lên'),
});

export const updateUserSchema = z.object({
  fullName: z.string().min(2, 'Họ và tên tối thiểu 2 ký tự').max(150).optional(),
  phone: z.string().regex(/^[0-9]{9,11}$/, 'Số điện thoại không đúng định dạng').optional().or(z.literal('')),
  specialty: z.string().max(255).optional(), // Dành cho bác sĩ
  department: z.string().max(255).optional(), // Dành cho lễ tân / admin
});

export const createPatientAccountSchema = z.object({
  fullName: z.string().min(2, 'Họ và tên tối thiểu 2 ký tự').max(150),
  phone: z.string().regex(/^[0-9]{9,11}$/, 'Số điện thoại không đúng định dạng (9-11 số)'),
  email: z.string().email('Email không đúng định dạng'),
  password: z.string().min(6, 'Mật khẩu phải từ 6 ký tự trở lên'),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']).default('OTHER'),
  dob: z.string().optional().or(z.literal('')),
  address: z.string().max(255).optional().or(z.literal('')),
});

export const updatePatientAccountSchema = z.object({
  fullName: z.string().min(2, 'Họ và tên tối thiểu 2 ký tự').max(150).optional(),
  phone: z.string().regex(/^[0-9]{9,11}$/, 'Số điện thoại không đúng định dạng (9-11 số)').optional(),
  email: z.string().email('Email không đúng định dạng').optional(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional(),
  dob: z.string().optional().nullable().or(z.literal('')),
  address: z.string().max(255).optional().nullable().or(z.literal('')),
});

export const updateAccountStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED']),
});

export const resetPatientPasswordSchema = z.object({
  password: z.string().min(6, 'Mật khẩu mới phải từ 6 ký tự trở lên'),
});

export const updateMyProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Họ và tên tối thiểu 2 ký tự').max(150),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9]{9,11}$/, 'Số điện thoại không đúng định dạng (9-11 số)')
    .optional()
    .nullable()
    .or(z.literal('')),
  email: z.string().trim().email('Địa chỉ Gmail / Email không đúng định dạng'),
  dob: z.string().optional().nullable().or(z.literal('')),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional(),
  address: z.string().max(255).optional().nullable().or(z.literal('')),
  avatarUrl: z
    .string()
    .trim()
    .max(255, 'Đường dẫn ảnh đại diện tối đa 255 ký tự')
    .optional()
    .nullable()
    .or(z.literal('')),
  department: z.string().trim().max(100).optional().nullable().or(z.literal('')),
  specialty: z.string().trim().max(150).optional().nullable().or(z.literal('')),
  licenseNumber: z.string().trim().max(50).optional().nullable().or(z.literal('')),
  experienceYears: z.coerce.number().int().min(0).max(80).optional().nullable(),
  roomNumber: z.string().trim().max(20).optional().nullable().or(z.literal('')),
  bio: z.string().trim().max(2000).optional().nullable().or(z.literal('')),
});

export const uploadAvatarSchema = z.object({
  imageBase64: z.string().min(20, 'Dữ liệu ảnh không hợp lệ'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Vui lòng nhập mật khẩu hiện tại'),
  newPassword: z.string().min(6, 'Mật khẩu mới phải từ 6 ký tự trở lên'),
});
