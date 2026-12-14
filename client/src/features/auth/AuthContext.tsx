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
  updateUserProfile: (updatedUser: AuthUser) => void;
  refreshProfile: () => Promise<AuthUser | null>;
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
      if (!storedToken || storedToken.startsWith('mock_token_for_')) {
        if (storedToken) {
          localStorage.removeItem('smilecare_token');
          localStorage.removeItem('smilecare_user');
          setToken(null);
          setUser(null);
        }
        setIsLoading(false);
        return;
      }

      try {
        const profile = await apiRequest<AuthUser>('/auth/me');
        setUser(profile);
        localStorage.setItem('smilecare_user', JSON.stringify(profile));
      } catch {
        if (!localStorage.getItem('smilecare_token')) {
          setToken(null);
          setUser(null);
        }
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

  const updateUserProfile = (updatedUser: AuthUser) => {
    setUser(updatedUser);
    localStorage.setItem('smilecare_user', JSON.stringify(updatedUser));
  };

  const refreshProfile = async (): Promise<AuthUser | null> => {
    const storedToken = localStorage.getItem('smilecare_token');
    if (!storedToken) return null;
    const profile = await apiRequest<AuthUser>('/auth/me');
    updateUserProfile(profile);
    return profile;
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
        updateUserProfile,
        refreshProfile,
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
