import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import {
  Users,
  Calendar,
  Clock,
  UserPlus,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  PhoneIncoming,
} from 'lucide-react';

export const ReceptionDashboard: React.FC = () => {
  const { user } = useAuth();

  const stats = [
    { label: 'Lịch hẹn hôm nay', value: '28', change: '8 ca sáng, 20 ca chiều', color: '#0284c7' },
    { label: 'Đã check-in tiếp đón', value: '14', change: 'Đang trong phòng khám / chờ', color: '#0d9488' },
    { label: 'Bệnh nhân đang chờ', value: '4', change: 'Thời gian chờ TB: 12 phút', color: '#f59e0b' },
    { label: 'Đã hoàn tất khám', value: '10', change: 'Đã xuất phiếu thu', color: '#10b981' },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>
            Bảng Điều Phối Ca Trực Lễ Tân
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
            Chào mừng {user?.fullName}! Ca trực: Sáng & Chiều • Phòng khám SmileCare Trung Tâm
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <Link to="/reception/queue" className="btn btn-primary">
            <Clock size={16} /> Mở Bảng Hàng Chờ Trực Tiếp
          </Link>
          <Link to="/reception/patients" className="btn btn-secondary">
            <UserPlus size={16} /> Tiếp Nhận Tại Quầy
          </Link>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-4 gap-6" style={{ marginBottom: '2rem' }}>
        {stats.map((s, idx) => (
          <div key={idx} className="glass-panel" style={{ padding: '1.5rem' }}>
            <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>{s.label}</div>
            <div style={{ fontSize: '2.25rem', fontWeight: 800, color: s.color, margin: '0.25rem 0' }}>
              {s.value}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>{s.change}</div>
          </div>
        ))}
      </div>

      {/* Quick Action Columns */}
      <div className="grid grid-cols-2 gap-6">
        {/* Next Incoming Patients */}
        <div className="glass-panel" style={{ padding: '1.75rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a' }}>
              Bệnh Nhân Sắp Đến (Theo Khung Giờ)
            </h2>
            <Link to="/reception/schedule" style={{ fontSize: '0.85rem', color: '#0284c7', fontWeight: 600 }}>
              Xem toàn viện <ArrowRight size={14} style={{ display: 'inline' }} />
            </Link>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {[
              { time: '11:30', name: 'Nguyễn Văn Hải', code: 'LH-20261020-011', doctor: 'BS. Nam', service: 'Cắt chỉ răng khôn' },
              { time: '13:30', name: 'Trần Thị Thu Hà', code: 'LH-20261020-012', doctor: 'BS. Phương', service: 'Thử sườn răng sứ Cercon' },
              { time: '14:00', name: 'Lê Minh Trí', code: 'LH-20261020-013', doctor: 'BS. Dũng', service: 'Khám răng khôn mọc lệch' },
            ].map((p, idx) => (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0.85rem 1rem',
                  background: '#f8fafc',
                  borderRadius: '8px',
                  border: '1px solid #e2e8f0',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontWeight: 700, color: '#0284c7', fontSize: '0.9rem' }}>{p.time}</span>
                    <strong style={{ color: '#0f172a', fontSize: '0.95rem' }}>{p.name}</strong>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                    {p.service} • Phụ trách: {p.doctor}
                  </div>
                </div>
                <Link to="/reception/queue" className="btn btn-outline" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}>
                  Check-in
                </Link>
              </div>
            ))}
          </div>
        </div>

        {/* Quick Hotline / Phone Booking */}
        <div className="glass-panel" style={{ padding: '1.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '1.25rem' }}>
            <PhoneIncoming size={20} color="#0284c7" />
            <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a' }}>
              Tiếp Nhận Cuộc Gọi Hotline / Khách Quầy
            </h2>
          </div>

          <p style={{ fontSize: '0.875rem', color: '#64748b', lineHeight: 1.6, marginBottom: '1.5rem' }}>
            Tạo nhanh hồ sơ bệnh nhân mới và đặt lịch khám tức thời khi khách gọi đến hotline 1900 6868 hoặc trực tiếp vào quầy lễ tân.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <Link to="/reception/patients" className="btn btn-primary" style={{ justifyContent: 'center', padding: '0.75rem' }}>
              <UserPlus size={16} /> Tạo Hồ Sơ Bệnh Nhân Mới & Đặt Lịch
            </Link>
            <Link to="/reception/schedule" className="btn btn-secondary" style={{ justifyContent: 'center', padding: '0.75rem' }}>
              <Calendar size={16} /> Tra Cứu Ca Trực & Bác Sĩ Đang Trống
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
