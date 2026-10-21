import React, { createContext, useContext, useState, useEffect } from 'react';
import { AuthUser, UserRole } from '../../types/auth';
import { apiRequest } from '../../services/api';

interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (identifier: string, passwordPlain: string) => Promise<AuthUser>;
  register: (patientData: any) => Promise<AuthUser>;
  logout: () => void;
  switchRoleDev: (role: UserRole) => void;
  hasRole: (roles: UserRole | UserRole[]) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(() => {
    const saved = localStorage.getItem('smilecare_user');
    if (saved) {
      try { return JSON.parse(saved); } catch { return null; }
    }
    return null;
  });

  const [token, setToken] = useState<string | null>(() => {
    return localStorage.getItem('smilecare_token');
  });

  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Tự động kiểm tra session người dùng khi tải trang
  useEffect(() => {
    const checkSession = async () => {
      const storedToken = localStorage.getItem('smilecare_token');
      if (!storedToken) {
        setIsLoading(false);
        return;
      }

      try {
        const profile = await apiRequest<AuthUser>('/auth/me');
        setUser(profile);
        localStorage.setItem('smilecare_user', JSON.stringify(profile));
      } catch {
        // Nếu API backend offline hoặc chưa có MySQL, giữ phiên mock nếu có
        console.warn('[Auth] Không thể đồng bộ từ /api/auth/me, sử dụng trạng thái lưu trữ hiện tại.');
      } finally {
        setIsLoading(false);
      }
    };

    checkSession();
  }, []);

  const login = async (identifier: string, passwordPlain: string): Promise<AuthUser> => {
    setIsLoading(true);
    try {
      const data = await apiRequest<{ user: AuthUser; accessToken: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password: passwordPlain }),
      });

      setUser(data.user);
      setToken(data.accessToken);
      localStorage.setItem('smilecare_token', data.accessToken);
      localStorage.setItem('smilecare_user', JSON.stringify(data.user));
      return data.user;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (patientData: any): Promise<AuthUser> => {
    setIsLoading(true);
    try {
      const data = await apiRequest<{ user: AuthUser; accessToken: string }>('/auth/register-patient', {
        method: 'POST',
        body: JSON.stringify(patientData),
      });

      setUser(data.user);
      setToken(data.accessToken);
      localStorage.setItem('smilecare_token', data.accessToken);
      localStorage.setItem('smilecare_user', JSON.stringify(data.user));
      return data.user;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('smilecare_token');
    localStorage.removeItem('smilecare_user');
  };

  // Tiện ích chuyển nhanh vai trò dành cho kiểm thử và duyệt giao diện (Development Role Switcher)
  const switchRoleDev = (role: UserRole) => {
    let mockUser: AuthUser;
    if (role === 'PATIENT') {
      mockUser = {
        id: 101,
        role: 'PATIENT',
        roleName: 'Bệnh nhân',
        fullName: 'Nguyễn Bích Ngọc',
        phone: '0901234567',
        email: 'ngoc.patient@smilecare.vn',
        patient: {
          id: 1,
          patient_code: 'BN-2026-0101',
          full_name: 'Nguyễn Bích Ngọc',
          gender: 'FEMALE',
          dob: '1998-05-12',
          phone: '0901234567',
        },
      };
    } else if (role === 'RECEPTIONIST') {
      mockUser = {
        id: 202,
        role: 'RECEPTIONIST',
        roleName: 'Lễ tân phòng khám',
        fullName: 'Trần Thị Thu Thảo',
        email: 'thao.reception@smilecare.vn',
        staff: {
          id: 1,
          employee_code: 'LT-01',
          department: 'RECEPTION',
        },
      };
    } else if (role === 'DENTIST') {
      mockUser = {
        id: 303,
        role: 'DENTIST',
        roleName: 'Bác sĩ Nha khoa',
        fullName: 'ThS. BS. Nguyễn Hoàng Nam',
        email: 'nam.dentist@smilecare.vn',
        dentist: {
          id: 1,
          employee_code: 'BS-01',
          specialty: 'Chỉnh nha & Implant',
          license_number: 'CCHN-019283-HCM',
          room_number: 'Phòng 201',
        },
      };
    } else {
      mockUser = {
        id: 999,
        role: 'ADMIN',
        roleName: 'Quản trị viên phòng khám',
        fullName: 'Lê Minh Tuấn (Admin)',
        email: 'admin@smilecare.vn',
      };
    }

    const mockToken = `mock_token_for_${role.toLowerCase()}`;
    setUser(mockUser);
    setToken(mockToken);
    localStorage.setItem('smilecare_token', mockToken);
    localStorage.setItem('smilecare_user', JSON.stringify(mockUser));
  };

  const hasRole = (roles: UserRole | UserRole[]): boolean => {
    if (!user) return false;
    const roleList = Array.isArray(roles) ? roles : [roles];
    return roleList.includes(user.role);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user,
        isLoading,
        login,
        register,
        logout,
        switchRoleDev,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth phải được sử dụng bên trong AuthProvider');
  }
  return context;
};
