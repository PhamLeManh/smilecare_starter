import React from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import {
  Calendar,
  Phone,
  Clock,
  MapPin,
  User,
  LogOut,
  Sparkles,
  ShieldCheck,
  LayoutDashboard,
} from 'lucide-react';
import { UserRole } from '../types/auth';

export const PublicLayout: React.FC = () => {
  const { user, isAuthenticated, logout, switchRoleDev } = useAuth();
  const location = useLocation();

  const getPortalLink = () => {
    if (!user) return '/login';
    if (user.role === 'PATIENT') return '/my-appointments';
    if (user.role === 'RECEPTIONIST') return '/reception';
    if (user.role === 'DENTIST') return '/dentist';
    if (user.role === 'ADMIN') return '/admin';
    return '/';
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Top Notification Bar */}
      <div
        style={{
          backgroundColor: '#0f172a',
          color: '#94a3b8',
          fontSize: '0.8rem',
          padding: '0.45rem 1.5rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.5rem',
        }}
      >
        <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'center' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Phone size={13} color="#2dd4bf" /> Hotline: <strong style={{ color: '#ffffff' }}>1900 6868</strong>
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Clock size={13} color="#2dd4bf" /> Giờ khám: 08:00 - 20:00 (Thứ 2 - Chủ Nhật)
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <MapPin size={13} color="#2dd4bf" /> 123 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh
          </span>
        </div>

        {/* Quick Role Switcher Bar for Review / Testing */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <span style={{ color: '#cbd5e1', fontSize: '0.75rem', fontWeight: 600 }}>Test Phân Hệ:</span>
          {(['PATIENT', 'RECEPTIONIST', 'DENTIST', 'ADMIN'] as UserRole[]).map((r) => (
            <button
              key={r}
              onClick={() => switchRoleDev(r)}
              style={{
                fontSize: '0.72rem',
                padding: '0.15rem 0.45rem',
                borderRadius: '4px',
                border: user?.role === r ? '1px solid #2dd4bf' : '1px solid #334155',
                background: user?.role === r ? '#0d9488' : '#1e293b',
                color: '#ffffff',
                cursor: 'pointer',
                fontWeight: user?.role === r ? '700' : '400',
              }}
            >
              {r === 'PATIENT' ? 'Bệnh nhân' : r === 'RECEPTIONIST' ? 'Lễ tân' : r === 'DENTIST' ? 'Bác sĩ' : 'Quản trị'}
            </button>
          ))}
        </div>
      </div>

      {/* Main Glass Header */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 30,
          background: 'rgba(255, 255, 255, 0.92)',
          backdropFilter: 'blur(12px)',
          borderBottom: '1px solid #e2e8f0',
        }}
      >
        <div
          className="container"
          style={{
            height: '70px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          {/* Brand Logo */}
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                background: 'linear-gradient(135deg, #0d9488 0%, #0284c7 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                boxShadow: '0 4px 10px rgba(13, 148, 136, 0.3)',
              }}
            >
              <Sparkles size={22} />
            </div>
            <div>
              <span style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em' }}>
                Smile<span style={{ color: '#0d9488' }}>Care</span>
              </span>
              <span style={{ display: 'block', fontSize: '0.7rem', color: '#64748b', fontWeight: 600, letterSpacing: '0.08em' }}>
                DENTAL CLINIC
              </span>
            </div>
          </Link>

          {/* Navigation Menu */}
          <nav style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Link
              to="/"
              style={{
                padding: '0.5rem 0.85rem',
                fontSize: '0.9rem',
                fontWeight: 600,
                color: location.pathname === '/' ? '#0d9488' : '#334155',
                borderRadius: '6px',
              }}
            >
              Trang Chủ
            </Link>
            <Link
              to="/services"
              style={{
                padding: '0.5rem 0.85rem',
                fontSize: '0.9rem',
                fontWeight: 600,
                color: location.pathname.startsWith('/services') ? '#0d9488' : '#334155',
                borderRadius: '6px',
              }}
            >
              Dịch Vụ & Bảng Giá
            </Link>
            <Link
              to="/dentists"
              style={{
                padding: '0.5rem 0.85rem',
                fontSize: '0.9rem',
                fontWeight: 600,
                color: location.pathname.startsWith('/dentists') ? '#0d9488' : '#334155',
                borderRadius: '6px',
              }}
            >
              Đội Ngũ Bác Sĩ
            </Link>

            {isAuthenticated && user?.role === 'PATIENT' && (
              <>
                <Link
                  to="/my-appointments"
                  style={{
                    padding: '0.5rem 0.85rem',
                    fontSize: '0.9rem',
                    fontWeight: 600,
                    color: location.pathname.startsWith('/my-appointments') ? '#0d9488' : '#334155',
                    borderRadius: '6px',
                  }}
                >
                  Lịch Hẹn Của Tôi
                </Link>
                <Link
                  to="/my-records"
                  style={{
                    padding: '0.5rem 0.85rem',
                    fontSize: '0.9rem',
                    fontWeight: 600,
                    color: location.pathname.startsWith('/my-records') ? '#0d9488' : '#334155',
                    borderRadius: '6px',
                  }}
                >
                  Hồ Sơ Y Tế
                </Link>
              </>
            )}
          </nav>

          {/* Right Action Section */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            {isAuthenticated ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                {user?.role !== 'PATIENT' ? (
                  <Link to={getPortalLink()} className="btn btn-primary" style={{ padding: '0.5rem 1rem' }}>
                    <LayoutDashboard size={16} /> Cổng {user?.roleName || user?.role}
                  </Link>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#f8fafc', padding: '0.35rem 0.75rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                    <User size={15} color="#0d9488" />
                    <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#0f172a' }}>{user.fullName}</span>
                  </div>
                )}
                <button
                  onClick={logout}
                  title="Đăng xuất"
                  style={{
                    background: '#f1f5f9',
                    border: '1px solid #cbd5e1',
                    borderRadius: '8px',
                    padding: '0.5rem',
                    display: 'flex',
                    alignItems: 'center',
                    cursor: 'pointer',
                    color: '#64748b',
                  }}
                >
                  <LogOut size={16} />
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Link to="/login" className="btn btn-secondary" style={{ padding: '0.5rem 0.9rem' }}>
                  Đăng Nhập
                </Link>
                <Link to="/register" className="btn btn-outline" style={{ padding: '0.5rem 0.9rem' }}>
                  Đăng Ký
                </Link>
              </div>
            )}

            <Link to="/booking" className="btn btn-primary" style={{ padding: '0.55rem 1.15rem' }}>
              <Calendar size={16} /> Đặt Lịch Khám
            </Link>
          </div>
        </div>
      </header>

      {/* Main Page Content */}
      <main style={{ flex: 1 }}>
        <Outlet />
      </main>

      {/* Professional Dental Footer */}
      <footer style={{ backgroundColor: '#0f172a', color: '#94a3b8', paddingTop: '3.5rem', paddingBottom: '2rem', borderTop: '1px solid #1e293b' }}>
        <div className="container">
          <div className="grid grid-cols-4 gap-6" style={{ marginBottom: '3rem' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '1rem' }}>
                <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#0d9488', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
                  <Sparkles size={20} />
                </div>
                <span style={{ fontSize: '1.25rem', fontWeight: 800, color: '#ffffff' }}>SmileCare</span>
              </div>
              <p style={{ fontSize: '0.875rem', lineHeight: '1.6', color: '#94a3b8' }}>
                Hệ sinh thái nha khoa kỹ thuật số tiêu chuẩn quốc tế. Cung cấp dịch vụ điều trị thẩm mỹ, chỉnh nha và phục hình răng chuyên sâu.
              </p>
            </div>

            <div>
              <h4 style={{ color: '#ffffff', fontSize: '0.95rem', fontWeight: 700, marginBottom: '1rem' }}>Dịch Vụ Nổi Bật</h4>
              <ul style={{ listStyle: 'none', fontSize: '0.875rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <li><Link to="/services" style={{ color: '#94a3b8' }}>Chỉnh nha niềng răng</Link></li>
                <li><Link to="/services" style={{ color: '#94a3b8' }}>Cấy ghép Implant kỹ thuật số</Link></li>
                <li><Link to="/services" style={{ color: '#94a3b8' }}>Bọc răng sứ thẩm mỹ</Link></li>
                <li><Link to="/services" style={{ color: '#94a3b8' }}>Nhổ răng khôn không đau</Link></li>
                <li><Link to="/services" style={{ color: '#94a3b8' }}>Tẩy trắng răng Laser</Link></li>
              </ul>
            </div>

            <div>
              <h4 style={{ color: '#ffffff', fontSize: '0.95rem', fontWeight: 700, marginBottom: '1rem' }}>Liên Kết Phân Hệ</h4>
              <ul style={{ listStyle: 'none', fontSize: '0.875rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <li><Link to="/booking" style={{ color: '#94a3b8' }}>Đặt lịch khám trực tuyến</Link></li>
                <li><Link to="/reception" style={{ color: '#94a3b8' }}>Cổng Lễ Tân (Tiếp đón & Hàng chờ)</Link></li>
                <li><Link to="/dentist" style={{ color: '#94a3b8' }}>Cổng Bác Sĩ (Khám & Sơ đồ răng)</Link></li>
                <li><Link to="/admin" style={{ color: '#94a3b8' }}>Cổng Quản Trị (Báo cáo & Nhân sự)</Link></li>
              </ul>
            </div>

            <div>
              <h4 style={{ color: '#ffffff', fontSize: '0.95rem', fontWeight: 700, marginBottom: '1rem' }}>Tiêu Chuẩn Y Tế</h4>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem', color: '#2dd4bf' }}>
                <ShieldCheck size={20} />
                <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Bộ Y Tế cấp phép hoạt động</span>
              </div>
              <p style={{ fontSize: '0.8rem', color: '#64748b' }}>
                Số GP: 08892/HCM-GPHĐ<br />
                Phòng khám vô trùng áp lực dương chuẩn Châu Âu.
              </p>
            </div>
          </div>

          <div style={{ borderTop: '1px solid #1e293b', paddingTop: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', color: '#64748b' }}>
            <span>© 2026 Nha Khoa SmileCare. Bản quyền thuộc về hệ thống SmileCare Dental.</span>
            <span>Thiết kế theo chuẩn RBAC 4 Phân Hệ & Cơ sở dữ liệu MySQL đồng bộ.</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
