import React, { useState, useEffect } from 'react';
import { Outlet, NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import {
  Sparkles,
  LogOut,
  ArrowLeft,
  Users,
  Calendar,
  Clock,
  Activity,
  FileText,
  DollarSign,
  ShieldCheck,
  Settings,
  UserCheck,
  User,
  Layers,
  HeartHandshake,
  BarChart3,
  Menu,
  X,
} from 'lucide-react';
import { UserRole } from '../types/auth';

export const PortalLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  useEffect(() => {
    setMobileSidebarOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const getPortalInfo = () => {
    switch (user?.role) {
      case 'RECEPTIONIST':
        return {
          title: 'CỔNG LỄ TÂN & TIẾP ĐÓN',
          tag: 'Phân hệ B',
          color: '#0284c7',
          profilePath: '/reception/profile',
          navItems: [
            { to: '/reception', label: 'Tổng Quan Ca Trực', icon: <Layers size={18} /> },
            { to: '/reception/queue', label: 'Hàng Chờ Tiếp Đón', icon: <Clock size={18} /> },
            { to: '/reception/schedule', label: 'Lịch Khám Toàn Viện', icon: <Calendar size={18} /> },
            { to: '/reception/patients', label: 'Hồ Sơ & Đặt Tại Quầy', icon: <Users size={18} /> },
            { to: '/reception/billing', label: 'Thu Ngân & Hóa Đơn', icon: <DollarSign size={18} /> },
            { to: '/reception/profile', label: 'Trang Cá Nhân', icon: <User size={18} /> },
          ],
        };
      case 'DENTIST':
        return {
          title: 'CỔNG BÁC SĨ NHA KHOA',
          tag: 'Phân hệ C',
          color: '#0d9488',
          profilePath: '/dentist/profile',
          navItems: [
            { to: '/dentist', label: 'Lịch Khám Phân Công', icon: <Calendar size={18} /> },
            { to: '/dentist/encounters', label: 'Bệnh Án & Chẩn Đoán', icon: <FileText size={18} /> },
            { to: '/dentist/odontogram', label: 'Sơ Đồ Răng FDI (Odonto)', icon: <Activity size={18} /> },
            { to: '/dentist/treatment-plans', label: 'Phác Đồ Nhiều Buổi', icon: <HeartHandshake size={18} /> },
            { to: '/dentist/profile', label: 'Trang Cá Nhân', icon: <User size={18} /> },
          ],
        };
      case 'ADMIN':
      default:
        return {
          title: 'CỔNG QUẢN TRỊ PHÒNG KHÁM',
          tag: 'Phân hệ D',
          color: '#6366f1',
          profilePath: '/admin/profile',
          navItems: [
            { to: '/admin', label: 'Bảng Điều Khiển Tổng', icon: <BarChart3 size={18} /> },
            { to: '/admin/staff', label: 'Tài Khoản & Nhân Sự', icon: <UserCheck size={18} /> },
            { to: '/admin/patients', label: 'Tài Khoản Bệnh Nhân', icon: <Users size={18} /> },
            { to: '/admin/services', label: 'Dịch Vụ & Bảng Giá', icon: <DollarSign size={18} /> },
            { to: '/admin/invoices', label: 'Hóa Đơn & Thu Ngân', icon: <FileText size={18} /> },
            { to: '/admin/reports', label: 'Báo Cáo Doanh Thu', icon: <Activity size={18} /> },
            { to: '/admin/audit-logs', label: 'Nhật Ký Hệ Thống', icon: <ShieldCheck size={18} /> },
          ],
        };
    }
  };

  const portal = getPortalInfo();

  return (
    <div className="portal-container">
      {mobileSidebarOpen && (
        <div className="portal-backdrop" onClick={() => setMobileSidebarOpen(false)} />
      )}

      {/* Sidebar Navigation */}
      <aside className={`portal-sidebar ${mobileSidebarOpen ? 'open' : ''}`}>
        {/* Brand Header */}
        <div style={{ padding: '1.25rem 1.25rem', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.65rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                background: `linear-gradient(135deg, ${portal.color} 0%, #0f172a 100%)`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                flexShrink: 0,
              }}
            >
              <Sparkles size={18} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>SmileCare</div>
              <div style={{ fontSize: '0.68rem', fontWeight: 700, color: portal.color, letterSpacing: '0.04em' }}>
                {portal.title}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="portal-sidebar-close"
            onClick={() => setMobileSidebarOpen(false)}
            aria-label="Đóng menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* Portal Tag Badge */}
        <div style={{ padding: '0.75rem 1.25rem 0.25rem 1.25rem' }}>
          <span
            style={{
              display: 'inline-block',
              fontSize: '0.72rem',
              fontWeight: 700,
              padding: '0.2rem 0.5rem',
              borderRadius: '4px',
              backgroundColor: '#f1f5f9',
              color: '#475569',
              border: '1px solid #e2e8f0',
            }}
          >
            {portal.tag} — Chế độ nghiệp vụ
          </span>
        </div>

        {/* Navigation Links */}
        <nav style={{ flex: 1, padding: '0.75rem 0', display: 'flex', flexDirection: 'column' }}>
          {portal.navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/reception' || item.to === '/dentist' || item.to === '/admin'}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        {/* Back to Patient Website & Logout */}
        <div style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <Link
            to="/"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              fontSize: '0.85rem',
              color: '#64748b',
              padding: '0.5rem',
              borderRadius: '6px',
            }}
          >
            <ArrowLeft size={16} /> Về Website Bệnh Nhân
          </Link>
          <button
            onClick={handleLogout}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              fontSize: '0.85rem',
              color: '#ef4444',
              padding: '0.5rem',
              borderRadius: '6px',
              border: 'none',
              background: 'transparent',
              cursor: 'pointer',
              fontWeight: 600,
            }}
          >
            <LogOut size={16} /> Đăng Xuất Khỏi Cổng
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="portal-content">
        {/* Top Header */}
        <header className="portal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
            <button
              type="button"
              className="portal-menu-btn"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Mở menu cổng nghiệp vụ"
            >
              <Menu size={20} />
            </button>
            <h2 className="portal-title-text" style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {portal.title}
            </h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            {/* User Profile Tag */}
            <Link
              to={portal.profilePath}
              title="Trang cá nhân"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
                padding: '0.35rem 0.75rem 0.35rem 0.45rem',
                borderRadius: '9999px',
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
              }}
            >
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  background: '#e2e8f0',
                  color: '#0f172a',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  overflow: 'hidden',
                  flexShrink: 0,
                }}
              >
                {user?.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.fullName}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  user?.fullName ? user.fullName.charAt(0) : 'U'
                )}
              </div>
              <div className="portal-user-meta">
                <div style={{ fontSize: '0.875rem', fontWeight: 600, color: '#0f172a' }}>
                  {user?.fullName}
                </div>
                <div style={{ fontSize: '0.725rem', color: '#64748b' }}>
                  {user?.roleName || user?.role} {user?.dentist?.specialty ? `• ${user.dentist.specialty}` : ''}
                </div>
              </div>
            </Link>
          </div>
        </header>

        {/* Content Body */}
        <main className="portal-body">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
