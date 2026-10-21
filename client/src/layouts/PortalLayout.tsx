import React from 'react';
import { Outlet, NavLink, Link, useNavigate } from 'react-router-dom';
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
  Layers,
  HeartHandshake,
  BarChart3,
} from 'lucide-react';
import { UserRole } from '../types/auth';

export const PortalLayout: React.FC = () => {
  const { user, logout, switchRoleDev } = useAuth();
  const navigate = useNavigate();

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
          navItems: [
            { to: '/reception', label: 'Tổng Quan Ca Trực', icon: <Layers size={18} /> },
            { to: '/reception/queue', label: 'Hàng Chờ Tiếp Đón', icon: <Clock size={18} /> },
            { to: '/reception/schedule', label: 'Lịch Khám Toàn Viện', icon: <Calendar size={18} /> },
            { to: '/reception/patients', label: 'Hồ Sơ & Đặt Tại Quầy', icon: <Users size={18} /> },
          ],
        };
      case 'DENTIST':
        return {
          title: 'CỔNG BÁC SĨ NHA KHOA',
          tag: 'Phân hệ C',
          color: '#0d9488',
          navItems: [
            { to: '/dentist', label: 'Lịch Khám Phân Công', icon: <Calendar size={18} /> },
            { to: '/dentist/encounters', label: 'Bệnh Án & Chẩn Đoán', icon: <FileText size={18} /> },
            { to: '/dentist/odontogram', label: 'Sơ Đồ Răng FDI (Odonto)', icon: <Activity size={18} /> },
            { to: '/dentist/treatment-plans', label: 'Phác Đồ Nhiều Buổi', icon: <HeartHandshake size={18} /> },
          ],
        };
      case 'ADMIN':
      default:
        return {
          title: 'CỔNG QUẢN TRỊ PHÒNG KHÁM',
          tag: 'Phân hệ D',
          color: '#6366f1',
          navItems: [
            { to: '/admin', label: 'Bảng Điều Khiển Tổng', icon: <BarChart3 size={18} /> },
            { to: '/admin/staff', label: 'Tài Khoản & Nhân Sự', icon: <UserCheck size={18} /> },
            { to: '/admin/services', label: 'Dịch Vụ & Bảng Giá', icon: <DollarSign size={18} /> },
            { to: '/admin/reports', label: 'Báo Cáo Doanh Thu', icon: <Activity size={18} /> },
            { to: '/admin/audit-logs', label: 'Nhật Ký Hệ Thống', icon: <ShieldCheck size={18} /> },
          ],
        };
    }
  };

  const portal = getPortalInfo();

  return (
    <div className="portal-container">
      {/* Sidebar Navigation */}
      <aside className="portal-sidebar">
        {/* Brand Header */}
        <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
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
            }}
          >
            <Sparkles size={18} />
          </div>
          <div>
            <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>SmileCare</div>
            <div style={{ fontSize: '0.68rem', fontWeight: 700, color: portal.color, letterSpacing: '0.04em' }}>
              {portal.title}
            </div>
          </div>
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

        {/* Role Quick Switcher in Sidebar (Dev Helper) */}
        <div style={{ padding: '0.85rem 1rem', background: '#f8fafc', borderTop: '1px solid #e2e8f0', borderBottom: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 700, marginBottom: '0.4rem' }}>
            CHUYỂN PHÂN HỆ TEST:
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.35rem' }}>
            {(['PATIENT', 'RECEPTIONIST', 'DENTIST', 'ADMIN'] as UserRole[]).map((r) => (
              <button
                key={r}
                onClick={() => {
                  switchRoleDev(r);
                  if (r === 'PATIENT') navigate('/my-appointments');
                  else if (r === 'RECEPTIONIST') navigate('/reception');
                  else if (r === 'DENTIST') navigate('/dentist');
                  else navigate('/admin');
                }}
                style={{
                  fontSize: '0.7rem',
                  padding: '0.3rem',
                  borderRadius: '4px',
                  border: user?.role === r ? `1.5px solid ${portal.color}` : '1px solid #cbd5e1',
                  background: user?.role === r ? '#ffffff' : '#f1f5f9',
                  color: user?.role === r ? portal.color : '#475569',
                  fontWeight: user?.role === r ? 700 : 500,
                  cursor: 'pointer',
                }}
              >
                {r === 'PATIENT' ? 'Bệnh nhân' : r === 'RECEPTIONIST' ? 'Lễ tân' : r === 'DENTIST' ? 'Bác sĩ' : 'Quản trị'}
              </button>
            ))}
          </div>
        </div>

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
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0f172a' }}>
              {portal.title}
            </h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            {/* User Profile Tag */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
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
                }}
              >
                {user?.fullName ? user.fullName.charAt(0) : 'U'}
              </div>
              <div>
                <div style={{ fontSize: '0.875rem', fontWeight: 600, color: '#0f172a' }}>
                  {user?.fullName}
                </div>
                <div style={{ fontSize: '0.725rem', color: '#64748b' }}>
                  {user?.roleName || user?.role} {user?.dentist?.specialty ? `• ${user.dentist.specialty}` : ''}
                </div>
              </div>
            </div>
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
