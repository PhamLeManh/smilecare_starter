export type UserRole = 'PATIENT' | 'RECEPTIONIST' | 'DENTIST' | 'ADMIN';

export type UserStatus = 'PENDING_ACTIVATION' | 'ACTIVE' | 'SUSPENDED';

export interface AuthUser {
  id: number;
  role: UserRole;
  email?: string;
  phone?: string;
  fullName: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}
