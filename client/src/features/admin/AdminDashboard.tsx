import React from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Users, DollarSign, Calendar, TrendingUp, ShieldCheck, ArrowRight, UserPlus } from 'lucide-react';

export const AdminDashboard: React.FC = () => {
  const kpis = [
    { label: 'Doanh thu tháng này', value: '485.200.000 đ', change: '+18.4% so với tháng trước', color: '#0d9488' },
    { label: 'Lượt khám hoàn thành', value: '342 ca', change: '96% đúng hẹn', color: '#0284c7' },
    { label: 'Tỷ lệ lấp đầy ca trực', value: '88.5%', change: 'Cao nhất ở khung 09:00 - 11:30', color: '#6366f1' },
    { label: 'Tỷ lệ vắng mặt (No-show)', value: '3.2%', change: 'Giảm 1.5% nhờ nhắc lịch tự động', color: '#10b981' },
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
            <div style={{ fontSize: '0.78rem', color: '#10b981', fontWeight: 600 }}>{kpi.change}</div>
          </div>
        ))}
      </div>

      {/* Revenue by Doctor & Quick Shortcuts */}
      <div className="grid grid-cols-2 gap-6">
        {/* Doctor Performance */}
        <div className="glass-panel" style={{ padding: '1.75rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a' }}>
              Hiệu Suất & Doanh Thu Theo Bác Sĩ
            </h2>
            <Link to="/admin/reports" style={{ fontSize: '0.85rem', color: '#0d9488', fontWeight: 600 }}>
              Xem chi tiết <ArrowRight size={14} style={{ display: 'inline' }} />
            </Link>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {[
              { name: 'ThS. BS. Nguyễn Hoàng Nam', specialty: 'Chỉnh nha & Implant', cases: 112, rev: '215.000.000 đ', percent: '44%' },
              { name: 'BS. CKI. Lê Thị Mai Phương', specialty: 'Răng sứ thẩm mỹ', cases: 88, rev: '142.000.000 đ', percent: '29%' },
              { name: 'ThS. BS. Trần Quốc Dũng', specialty: 'Tiểu phẫu & Nha chu', cases: 94, rev: '78.200.000 đ', percent: '16%' },
              { name: 'BS. Đặng Hồng Phúc', specialty: 'Khám tổng quát', cases: 48, rev: '50.000.000 đ', percent: '11%' },
            ].map((d, idx) => (
              <div key={idx} style={{ paddingBottom: '0.75rem', borderBottom: idx < 3 ? '1px solid #f1f5f9' : 'none' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                  <strong style={{ color: '#0f172a', fontSize: '0.925rem' }}>{d.name}</strong>
                  <span style={{ fontWeight: 700, color: '#0d9488' }}>{d.rev}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: '#64748b' }}>
                  <span>{d.specialty} • {d.cases} ca điều trị</span>
                  <span>{d.percent} tổng doanh thu</span>
                </div>
              </div>
            ))}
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
                  Cấp tài khoản mới, gửi mã kích hoạt 48h qua email, phân ca trực tuần.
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
                  Ghi vết mọi hành vi sửa bệnh án, chỉnh sửa hóa đơn, hủy lịch khám.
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
