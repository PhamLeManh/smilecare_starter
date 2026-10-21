import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { Sparkles, Lock, Mail, ArrowRight, CheckCircle2, ShieldAlert } from 'lucide-react';
import { UserRole } from '../../types/auth';

export const LoginPage: React.FC = () => {
  const { login, switchRoleDev } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get('redirect') || '/';

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const user = await login(identifier, password);
      if (redirect && redirect !== '/') {
        navigate(redirect);
      } else {
        if (user.role === 'PATIENT') navigate('/my-appointments');
        else if (user.role === 'RECEPTIONIST') navigate('/reception');
        else if (user.role === 'DENTIST') navigate('/dentist');
        else if (user.role === 'ADMIN') navigate('/admin');
        else navigate('/');
      }
    } catch (err: any) {
      setError(err.message || 'Đăng nhập không thành công');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickRole = (role: UserRole) => {
    switchRoleDev(role);
    if (role === 'PATIENT') navigate('/my-appointments');
    else if (role === 'RECEPTIONIST') navigate('/reception');
    else if (role === 'DENTIST') navigate('/dentist');
    else if (role === 'ADMIN') navigate('/admin');
  };

  return (
    <div style={{ minHeight: 'calc(100vh - 70px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem 1rem' }}>
      <div className="glass-panel" style={{ width: '100%', maxWidth: '480px', padding: '2.5rem' }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '12px',
              background: 'linear-gradient(135deg, #0d9488 0%, #0284c7 100%)',
              color: '#ffffff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '0.75rem',
              boxShadow: '0 4px 12px rgba(13, 148, 136, 0.3)',
            }}
          >
            <Sparkles size={24} />
          </div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a' }}>Đăng Nhập SmileCare</h1>
          <p style={{ fontSize: '0.875rem', color: '#64748b', marginTop: '0.25rem' }}>
            Hệ thống dùng chung 4 phân hệ (Bệnh nhân, Lễ tân, Bác sĩ & Quản trị)
          </p>
        </div>

        {error && (
          <div
            style={{
              padding: '0.75rem 1rem',
              borderRadius: '8px',
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#dc2626',
              fontSize: '0.85rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              marginBottom: '1.25rem',
            }}
          >
            <ShieldAlert size={18} />
            <span>{error}</span>
          </div>
        )}

        {/* Regular Login Form */}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Email hoặc Số điện thoại</label>
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                className="form-input"
                style={{ paddingLeft: '2.5rem' }}
                placeholder="VD: 0901234567 hoặc user@smilecare.vn"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
              />
              <Mail size={16} color="#94a3b8" style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)' }} />
            </div>
          </div>

          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
              <label className="form-label" style={{ marginBottom: 0 }}>Mật khẩu</label>
              <Link to="/activate" style={{ fontSize: '0.8rem', color: '#0d9488', fontWeight: 600 }}>
                Kích hoạt tài khoản mới?
              </Link>
            </div>
            <div style={{ position: 'relative' }}>
              <input
                type="password"
                className="form-input"
                style={{ paddingLeft: '2.5rem' }}
                placeholder="Nhập mật khẩu..."
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <Lock size={16} color="#94a3b8" style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)' }} />
            </div>
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: '0.75rem', marginTop: '0.5rem' }} disabled={loading}>
            {loading ? 'Đang xác thực...' : 'Đăng Nhập'} <ArrowRight size={16} />
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: '1.25rem', fontSize: '0.875rem', color: '#64748b' }}>
          Chưa có tài khoản bệnh nhân?{' '}
          <Link to="/register" style={{ color: '#0d9488', fontWeight: 700 }}>
            Đăng ký ngay
          </Link>
        </div>

        {/* Quick Testing Role Switcher */}
        <div style={{ marginTop: '2rem', paddingTop: '1.5rem', borderTop: '1px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.75rem' }}>
            <CheckCircle2 size={15} color="#0d9488" />
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#475569' }}>
              HOẶC VÀO TRỰC TIẾP PHÂN HỆ ĐỂ TRẢI NGHIỆM:
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
            <button
              type="button"
              onClick={() => handleQuickRole('PATIENT')}
              className="btn btn-secondary"
              style={{ fontSize: '0.8rem', padding: '0.5rem', justifyContent: 'flex-start' }}
            >
              🧑 A. Bệnh Nhân
            </button>
            <button
              type="button"
              onClick={() => handleQuickRole('RECEPTIONIST')}
              className="btn btn-secondary"
              style={{ fontSize: '0.8rem', padding: '0.5rem', justifyContent: 'flex-start' }}
            >
              📋 B. Lễ Tân
            </button>
            <button
              type="button"
              onClick={() => handleQuickRole('DENTIST')}
              className="btn btn-secondary"
              style={{ fontSize: '0.8rem', padding: '0.5rem', justifyContent: 'flex-start' }}
            >
              👨‍⚕️ C. Bác Sĩ Nha Khoa
            </button>
            <button
              type="button"
              onClick={() => handleQuickRole('ADMIN')}
              className="btn btn-secondary"
              style={{ fontSize: '0.8rem', padding: '0.5rem', justifyContent: 'flex-start' }}
            >
              ⚙️ D. Quản Trị Viên
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
