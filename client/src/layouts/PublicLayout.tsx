import React, { useState, useEffect } from 'react';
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
  Menu,
  X,
} from 'lucide-react';
import { UserRole } from '../types/auth';

export const PublicLayout: React.FC = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const navItems = [
    { to: '/', label: 'Trang Chủ', active: location.pathname === '/' },
    { to: '/services', label: 'Dịch Vụ & Bảng Giá', active: location.pathname.startsWith('/services') },
    { to: '/dentists', label: 'Đội Ngũ Bác Sĩ', active: location.pathname.startsWith('/dentists') },
    ...(isAuthenticated && user?.role === 'PATIENT'
      ? [
          { to: '/my-appointments', label: 'Lịch Hẹn Của Tôi', active: location.pathname.startsWith('/my-appointments') },
          { to: '/my-records', label: 'Hồ Sơ Y Tế', active: location.pathname.startsWith('/my-records') },
          { to: '/profile', label: 'Trang Cá Nhân', active: location.pathname.startsWith('/profile') },
        ]
      : []),
  ];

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
        <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Phone size={13} color="#2dd4bf" /> Hotline: <strong style={{ color: '#ffffff' }}>1900 6868</strong>
          </span>
          <span className="public-topbar-secondary" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Clock size={13} color="#2dd4bf" /> Giờ khám: 08:00 - 20:00 (Thứ 2 - Chủ Nhật)
          </span>
          <span className="public-topbar-secondary" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <MapPin size={13} color="#2dd4bf" /> 123 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh
          </span>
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
            gap: '0.75rem',
          }}
        >
          {/* Brand Logo */}
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexShrink: 0 }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                background: 'linear-gradient(135deg, #0d9488 0%, #0284c7 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                boxShadow: '0 4px 10px rgba(13, 148, 136, 0.3)',
              }}
            >
              <Sparkles size={20} />
            </div>
            <div style={{ whiteSpace: 'nowrap' }}>
              <span style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em' }}>
                Smile<span style={{ color: '#0d9488' }}>Care</span>
              </span>
              <span style={{ display: 'block', fontSize: '0.68rem', color: '#64748b', fontWeight: 600, letterSpacing: '0.08em' }}>
                DENTAL CLINIC
              </span>
            </div>
          </Link>

          {/* Navigation Menu (Desktop 1 line) */}
          <nav className="public-desktop-nav" style={{ display: 'flex', alignItems: 'center', gap: '0.15rem', flexWrap: 'nowrap' }}>
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                style={{
                  padding: '0.45rem 0.6rem',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  color: item.active ? '#0d9488' : '#334155',
                  borderRadius: '6px',
                  whiteSpace: 'nowrap',
                }}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Right Action Section (Desktop) */}
          <div className="public-desktop-actions" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexShrink: 0 }}>
            {isAuthenticated ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                {user?.role !== 'PATIENT' ? (
                  <Link to={getPortalLink()} className="btn btn-primary" style={{ padding: '0.5rem 0.95rem', whiteSpace: 'nowrap' }}>
                    <LayoutDashboard size={16} /> Cổng {user?.roleName || user?.role}
                  </Link>
                ) : (
                  <Link
                    to="/profile"
                    title="Trang cá nhân"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      background: location.pathname.startsWith('/profile') ? '#f0fdfa' : '#f8fafc',
                      padding: '0.3rem 0.7rem 0.3rem 0.35rem',
                      borderRadius: '9999px',
                      border: `1px solid ${location.pathname.startsWith('/profile') ? '#5eead4' : '#e2e8f0'}`,
                      maxWidth: '165px',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {user.avatarUrl ? (
                      <img
                        src={user.avatarUrl}
                        alt={user.fullName}
                        style={{ width: '26px', height: '26px', borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
                      />
                    ) : (
                      <div
                        style={{
                          width: '26px',
                          height: '26px',
                          borderRadius: '50%',
                          background: '#ccfbf1',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <User size={14} color="#0d9488" />
                      </div>
                    )}
                    <span
                      style={{
                        fontSize: '0.83rem',
                        fontWeight: 600,
                        color: '#0f172a',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {user.fullName}
                    </span>
                  </Link>
                )}
                <button
                  onClick={logout}
                  title="Đăng xuất"
                  style={{
                    background: '#f1f5f9',
                    border: '1px solid #cbd5e1',
                    borderRadius: '8px',
                    padding: '0.48rem',
                    display: 'flex',
                    alignItems: 'center',
                    cursor: 'pointer',
                    color: '#64748b',
                    flexShrink: 0,
                  }}
                >
                  <LogOut size={16} />
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Link to="/login" className="btn btn-secondary" style={{ padding: '0.5rem 0.9rem', whiteSpace: 'nowrap' }}>
                  Đăng Nhập
                </Link>
                <Link to="/register" className="btn btn-outline" style={{ padding: '0.5rem 0.9rem', whiteSpace: 'nowrap' }}>
                  Đăng Ký
                </Link>
              </div>
            )}

            <Link to="/booking" className="btn btn-primary" style={{ padding: '0.5rem 1rem', fontSize: '0.86rem', whiteSpace: 'nowrap' }}>
              <Calendar size={15} /> Đặt Lịch Khám
            </Link>
          </div>

          {/* Mobile Controls */}
          <div className="public-mobile-controls">
            <Link to="/booking" className="btn btn-primary" style={{ padding: '0.45rem 0.75rem', fontSize: '0.82rem' }}>
              <Calendar size={14} /> Đặt Lịch
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Mở menu điều hướng"
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: '#f8fafc',
                color: '#0f172a',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="public-mobile-drawer">
            <nav style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', marginBottom: '0.85rem' }}>
              {navItems.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  style={{
                    padding: '0.7rem 0.85rem',
                    borderRadius: '8px',
                    fontSize: '0.95rem',
                    fontWeight: 600,
                    background: item.active ? '#f0fdfa' : 'transparent',
                    color: item.active ? '#0d9488' : '#1e293b',
                  }}
                >
                  {item.label}
                </Link>
              ))}
            </nav>

            <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {isAuthenticated ? (
                <>
                  {user?.role !== 'PATIENT' ? (
                    <Link to={getPortalLink()} onClick={() => setMobileMenuOpen(false)} className="btn btn-primary" style={{ width: '100%' }}>
                      <LayoutDashboard size={16} /> Vào Cổng {user?.roleName || user?.role}
                    </Link>
                  ) : (
                    <Link to="/profile" onClick={() => setMobileMenuOpen(false)} className="btn btn-secondary" style={{ width: '100%', justifyContent: 'flex-start' }}>
                      <User size={16} /> {user?.fullName} (Trang cá nhân)
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      logout();
                    }}
                    className="btn btn-secondary"
                    style={{ width: '100%', color: '#dc2626' }}
                  >
                    <LogOut size={16} /> Đăng Xuất
                  </button>
                </>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                  <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="btn btn-secondary">
                    Đăng Nhập
                  </Link>
                  <Link to="/register" onClick={() => setMobileMenuOpen(false)} className="btn btn-outline">
                    Đăng Ký
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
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

          <div style={{ borderTop: '1px solid #1e293b', paddingTop: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', fontSize: '0.8rem', color: '#64748b' }}>
            <span>© 2026 Nha Khoa SmileCare. Bản quyền thuộc về hệ thống SmileCare Dental.</span>
            <span>Thiết kế theo chuẩn RBAC 4 Phân Hệ & Cơ sở dữ liệu MySQL đồng bộ.</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
