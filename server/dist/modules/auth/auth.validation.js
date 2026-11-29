"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateUserSchema = exports.activateAccountSchema = exports.inviteStaffSchema = exports.loginSchema = exports.resendOtpSchema = exports.verifyOtpSchema = exports.registerPatientSchema = void 0;
const zod_1 = require("zod");
exports.registerPatientSchema = zod_1.z.object({
    fullName: zod_1.z.string().min(2, 'Họ và tên tối thiểu 2 ký tự').max(150),
    phone: zod_1.z.string().regex(/^[0-9]{9,11}$/, 'Số điện thoại không đúng định dạng (9-11 số)'),
    email: zod_1.z.string().email('Vui lòng nhập địa chỉ Gmail chính xác để nhận mã xác nhận OTP'),
    password: zod_1.z.string().min(6, 'Mật khẩu phải từ 6 ký tự trở lên'),
    gender: zod_1.z.enum(['MALE', 'FEMALE', 'OTHER']).default('OTHER'),
    dob: zod_1.z.string().optional(),
    address: zod_1.z.string().optional(),
});
exports.verifyOtpSchema = zod_1.z.object({
    email: zod_1.z.string().email('Email không đúng định dạng'),
    otp: zod_1.z.string().length(6, 'Mã OTP gồm đúng 6 chữ số').regex(/^[0-9]{6}$/, 'Mã OTP chỉ bao gồm chữ số'),
});
exports.resendOtpSchema = zod_1.z.object({
    email: zod_1.z.string().email('Email không đúng định dạng'),
});
exports.loginSchema = zod_1.z.object({
    identifier: zod_1.z.string().min(1, 'Vui lòng nhập Email hoặc Số điện thoại'),
    password: zod_1.z.string().min(1, 'Vui lòng nhập Mật khẩu'),
});
exports.inviteStaffSchema = zod_1.z.object({
    role: zod_1.z.enum(['RECEPTIONIST', 'DENTIST', 'ADMIN']),
    employeeCode: zod_1.z.string().min(2, 'Mã nhân viên tối thiểu 2 ký tự').max(30),
    fullName: zod_1.z.string().min(2, 'Họ và tên tối thiểu 2 ký tự').max(150),
    email: zod_1.z.string().email('Email công việc không đúng định dạng'),
    phone: zod_1.z.string().regex(/^[0-9]{9,11}$/, 'Số điện thoại không đúng định dạng').optional(),
    specialty: zod_1.z.string().optional(), // Dành cho bác sĩ
    licenseNumber: zod_1.z.string().optional(), // Số CCHN
    department: zod_1.z.string().optional(), // Dành cho nhân sự / lễ tân
});
exports.activateAccountSchema = zod_1.z.object({
    token: zod_1.z.string().min(10, 'Mã kích hoạt không hợp lệ'),
    password: zod_1.z.string().min(6, 'Mật khẩu mới phải từ 6 ký tự trở lên'),
});
exports.updateUserSchema = zod_1.z.object({
    fullName: zod_1.z.string().min(2, 'Họ và tên tối thiểu 2 ký tự').max(150).optional(),
    phone: zod_1.z.string().regex(/^[0-9]{9,11}$/, 'Số điện thoại không đúng định dạng').optional().or(zod_1.z.literal('')),
    specialty: zod_1.z.string().max(255).optional(), // Dành cho bác sĩ
    department: zod_1.z.string().max(255).optional(), // Dành cho lễ tân / admin
});
