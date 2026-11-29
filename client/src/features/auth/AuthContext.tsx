import React, { createContext, useContext, useState, useEffect } from 'react';
import { AuthUser, UserRole } from '../../types/auth';
import { apiRequest } from '../../services/api';

interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (identifier: string, passwordPlain: string) => Promise<AuthUser>;
  register: (patientData: any) => Promise<any>;
  verifyOtp: (email: string, otp: string) => Promise<AuthUser>;
  resendOtp: (email: string) => Promise<string>;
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

  const register = async (patientData: any): Promise<any> => {
    setIsLoading(true);
    try {
      const data = await apiRequest<any>('/auth/register-patient', {
        method: 'POST',
        body: JSON.stringify(patientData),
      });
      return data;
    } finally {
      setIsLoading(false);
    }
  };

  const verifyOtp = async (email: string, otp: string): Promise<AuthUser> => {
    setIsLoading(true);
    try {
      const data = await apiRequest<{ user: AuthUser; accessToken: string }>('/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ email, otp }),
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

  const resendOtp = async (email: string): Promise<string> => {
    const data = await apiRequest<{ message: string }>('/auth/resend-otp', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    return data.message;
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('smilecare_token');
    localStorage.removeItem('smilecare_user');
  };

  // Tiện ích chuyển nhanh vai trò (chỉ giữ tài khoản Admin thật trong hệ thống)
  const switchRoleDev = (role: UserRole) => {
    if (role === 'ADMIN') {
      const adminUser: AuthUser = {
        id: 4,
        role: 'ADMIN',
        roleName: 'Quản trị viên phòng khám',
        fullName: 'Lê Minh Tuấn (Admin)',
        email: 'admin@smilecare.vn',
        phone: '0904444444',
      };
      const mockToken = 'mock_token_for_admin';
      setUser(adminUser);
      setToken(mockToken);
      localStorage.setItem('smilecare_token', mockToken);
      localStorage.setItem('smilecare_user', JSON.stringify(adminUser));
    } else {
      console.warn(`[Auth] Hệ thống đã xóa dữ liệu mẫu. Vui lòng đăng nhập bằng tài khoản ${role} đã được tạo.`);
    }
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
        verifyOtp,
        resendOtp,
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
