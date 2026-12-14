import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Users, DollarSign, Calendar, TrendingUp, ShieldCheck, ArrowRight, UserPlus, UserX } from 'lucide-react';
import { apiRequest } from '../../services/api';
import { UserAvatar } from '../../components/UserAvatar';

export const AdminDashboard: React.FC = () => {
  const [staffList, setStaffList] = useState<any[]>([]);
  const [patientAccountCount, setPatientAccountCount] = useState(0);
  const [totalAppointments, setTotalAppointments] = useState(0);

  useEffect(() => {
    // Load real staff from DB
    apiRequest<any[]>('/auth/users')
      .then((data) => setStaffList(data || []))
      .catch(() => setStaffList([]));

    // Load patient accounts count
    apiRequest<any[]>('/auth/patients')
      .then((data) => setPatientAccountCount(Array.isArray(data) ? data.length : 0))
      .catch(() => setPatientAccountCount(0));

    // Load appointments
    apiRequest<any>('/appointments')
      .then((res) => {
        const list = Array.isArray(res?.data?.data)
          ? res.data.data
          : Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res)
          ? res
          : [];
        setTotalAppointments(list.length);
      })
      .catch(() => setTotalAppointments(0));
  }, []);

  const dentistStaff = staffList.filter((s) => s.role_code === 'DENTIST');
  const receptionStaff = staffList.filter((s) => s.role_code === 'RECEPTIONIST');

  const kpis = [
    { label: 'Tổng nhân sự', value: `${staffList.length} người`, change: `${dentistStaff.length} Bác sĩ, ${receptionStaff.length} Lễ tân`, color: '#0d9488' },
    { label: 'Lượt khám hệ thống', value: `${totalAppointments} ca`, change: 'Dữ liệu thời gian thực', color: '#0284c7' },
    { label: 'Tỷ lệ lấp đầy ca trực', value: staffList.length > 0 ? '0%' : 'Chưa có ca', change: 'Tính theo lịch làm việc', color: '#6366f1' },
    { label: 'Doanh thu phát sinh', value: '0 đ', change: 'Cập nhật từ hóa đơn', color: '#10b981' },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>
            Bảng Điều Khiển Quản Trị Hệ Thống (SmileCare Admin)
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
            Giám sát vận hành 4 phân hệ, quản lý nhân sự, dịch vụ, doanh thu và an toàn dữ liệu
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <Link to="/admin/staff" className="btn btn-primary">
            <UserPlus size={16} /> Cấp Tài Khoản Bác Sĩ / Lễ Tân
          </Link>
          <Link to="/admin/services" className="btn btn-secondary">
            <DollarSign size={16} /> Cấu Hình Bảng Giá
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-4 gap-6" style={{ marginBottom: '2rem' }}>
        {kpis.map((kpi, idx) => (
          <div key={idx} className="glass-panel" style={{ padding: '1.5rem' }}>
            <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>{kpi.label}</div>
            <div style={{ fontSize: '1.85rem', fontWeight: 800, color: kpi.color, margin: '0.35rem 0' }}>
              {kpi.value}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 600 }}>{kpi.change}</div>
          </div>
        ))}
      </div>

      {/* Revenue by Doctor & Quick Shortcuts */}
      <div className="grid grid-cols-2 gap-6">
        {/* Doctor Performance */}
        <div className="glass-panel" style={{ padding: '1.75rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a' }}>
              Đội Ngũ Bác Sĩ Trong Hệ Thống
            </h2>
            <Link to="/admin/staff" style={{ fontSize: '0.85rem', color: '#0d9488', fontWeight: 600 }}>
              Quản lý nhân sự <ArrowRight size={14} style={{ display: 'inline' }} />
            </Link>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {dentistStaff.length === 0 ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                <UserX size={28} style={{ margin: '0 auto 0.5rem auto', color: '#94a3b8' }} />
                <p style={{ fontWeight: 600, color: '#0f172a' }}>Chưa có tài khoản Bác sĩ nào</p>
                <p style={{ fontSize: '0.85rem', color: '#64748b', marginTop: '0.25rem' }}>
                  Bấm nút &quot;Cấp Tài Khoản Bác Sĩ / Lễ Tân&quot; ở trên để bắt đầu thêm nhân sự mới.
                </p>
              </div>
            ) : (
              dentistStaff.map((d, idx) => (
                <div key={idx} style={{ paddingBottom: '0.75rem', borderBottom: idx < dentistStaff.length - 1 ? '1px solid #f1f5f9' : 'none', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <UserAvatar name={d.full_name} src={d.avatar_url} size={38} fontSize="0.85rem" />
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                      <strong style={{ color: '#0f172a', fontSize: '0.925rem' }}>{d.full_name} ({d.employee_code || '—'})</strong>
                      <span className="badge badge-info">{d.status === 'ACTIVE' ? 'Hoạt động' : 'Chờ kích hoạt'}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: '#64748b' }}>
                      <span>{d.specialty || 'Nha khoa tổng quát'}</span>
                      <span>{d.email}</span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Administration Links */}
        <div className="glass-panel" style={{ padding: '1.75rem' }}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a', marginBottom: '1.25rem' }}>
            Cấu Hình & Quản Trị Hệ Thống
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <Link
              to="/admin/staff"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '1rem',
                borderRadius: '8px',
                border: '1px solid #e2e8f0',
                background: '#ffffff',
              }}
            >
              <div>
                <strong style={{ color: '#0f172a' }}>Quản Lý Bác Sĩ & Lễ Tân</strong>
                <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '0.2rem 0 0 0' }}>
                  Cấp tài khoản mới, sửa thông tin, khóa và xóa tài khoản nhân sự.
                </p>
              </div>
              <ArrowRight size={18} color="#0d9488" />
            </Link>

            <Link
              to="/admin/patients"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '1rem',
                borderRadius: '8px',
                border: '1px solid #e2e8f0',
                background: '#ffffff',
              }}
            >
              <div>
                <strong style={{ color: '#0f172a' }}>Quản Lý Tài Khoản Bệnh Nhân ({patientAccountCount})</strong>
                <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '0.2rem 0 0 0' }}>
                  Xem danh sách, tạo mới, kích hoạt, khóa/mở khóa và đặt lại mật khẩu bệnh nhân.
                </p>
              </div>
              <ArrowRight size={18} color="#0d9488" />
            </Link>

            <Link
              to="/admin/services"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '1rem',
                borderRadius: '8px',
                border: '1px solid #e2e8f0',
                background: '#ffffff',
              }}
            >
              <div>
                <strong style={{ color: '#0f172a' }}>Danh Mục Dịch Vụ & Thời Lượng</strong>
                <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '0.2rem 0 0 0' }}>
                  Cấu hình giá niêm yết, thời lượng (phút) để hệ thống tự động chia slot đặt lịch.
                </p>
              </div>
              <ArrowRight size={18} color="#0d9488" />
            </Link>

            <Link
              to="/admin/audit-logs"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '1rem',
                borderRadius: '8px',
                border: '1px solid #e2e8f0',
                background: '#ffffff',
              }}
            >
              <div>
                <strong style={{ color: '#0f172a' }}>Nhật Ký Thao Tác (Audit Trail)</strong>
                <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '0.2rem 0 0 0' }}>
                  Ghi vết mọi hành vi phân quyền, cấp tài khoản và thao tác hệ thống.
                </p>
              </div>
              <ArrowRight size={18} color="#0d9488" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
