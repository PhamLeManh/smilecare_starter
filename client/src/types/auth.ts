export type UserRole = 'PATIENT' | 'RECEPTIONIST' | 'DENTIST' | 'ADMIN';

export type UserStatus = 'PENDING_ACTIVATION' | 'ACTIVE' | 'SUSPENDED';

export interface PatientProfile {
  id: number;
  patient_code: string;
  full_name: string;
  gender: string;
  dob?: string;
  phone: string;
  email?: string;
  address?: string;
}

export interface DentistProfile {
  id: number;
  employee_code: string;
  specialty: string;
  license_number?: string;
  experience_years?: number;
  bio?: string;
  room_number?: string;
}

export interface StaffProfile {
  id: number;
  employee_code: string;
  department: string;
}

export interface AuthUser {
  id: number;
  role: UserRole;
  roleName?: string;
  email?: string;
  phone?: string;
  fullName: string;
  avatarUrl?: string;
  patient?: PatientProfile;
  dentist?: DentistProfile;
  staff?: StaffProfile;
}

export interface AuthState {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}
