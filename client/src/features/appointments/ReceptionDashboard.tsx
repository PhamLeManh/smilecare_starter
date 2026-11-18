import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import {
  Users,
  Calendar,
  Clock,
  UserPlus,
  ArrowRight,
  PhoneIncoming,
  CalendarCheck,
} from 'lucide-react';
import { apiRequest } from '../../services/api';

export const ReceptionDashboard: React.FC = () => {
  const { user } = useAuth();
  const [incomingPatients, setIncomingPatients] = useState<any[]>([]);
  const [stats, setStats] = useState({
    todayTotal: 0,
    checkedIn: 0,
    waiting: 0,
    completed: 0,
  });

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    // Fetch today's appointments
    apiRequest<any>(`/appointments?date=${today}`)
      .then((res) => {
        const list = Array.isArray(res?.data?.data)
          ? res.data.data
          : Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res)
          ? res
          : [];
        setIncomingPatients(list.slice(0, 5));
        setStats({
          todayTotal: list.length,
          checkedIn: list.filter((a: any) => a.status === 'CHECKED_IN' || a.status === 'IN_PROGRESS').length,
          waiting: list.filter((a: any) => a.status === 'CHECKED_IN').length,
          completed: list.filter((a: any) => a.status === 'COMPLETED').length,
        });
      })
      .catch(() => {
        setIncomingPatients([]);
      });
  }, []);

  const statCards = [
    { label: 'Lịch hẹn hôm nay', value: String(stats.todayTotal), change: 'Tổng lịch hẹn trong ngày', color: '#0284c7' },
    { label: 'Đã check-in tiếp đón', value: String(stats.checkedIn), change: 'Đang trong phòng / chờ', color: '#0d9488' },
    { label: 'Bệnh nhân đang chờ', value: String(stats.waiting), change: 'Chờ phân phòng khám', color: '#f59e0b' },
    { label: 'Đã hoàn tất khám', value: String(stats.completed), change: 'Đã hoàn tất phiên khám', color: '#10b981' },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>
            Bảng Điều Phối Ca Trực Lễ Tân
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
            Chào mừng {user?.fullName || 'Lễ tân'}! Phòng khám SmileCare Trung Tâm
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
        {statCards.map((s, idx) => (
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
            {incomingPatients.length === 0 ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                <CalendarCheck size={28} style={{ margin: '0 auto 0.5rem auto', color: '#94a3b8' }} />
                Chưa có lịch hẹn nào sắp đến hôm nay
              </div>
            ) : (
              incomingPatients.map((p, idx) => (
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
                      <span style={{ fontWeight: 700, color: '#0284c7', fontSize: '0.9rem' }}>{p.start_time?.slice(0, 5)}</span>
                      <strong style={{ color: '#0f172a', fontSize: '0.95rem' }}>{p.patient_name || p.patientName}</strong>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                      {p.service_name || p.serviceName} • Phụ trách: {p.dentist_name || p.dentistName}
                    </div>
                  </div>
                  <Link to="/reception/queue" className="btn btn-outline" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}>
                    Check-in
                  </Link>
                </div>
              ))
            )}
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
            Tạo nhanh hồ sơ bệnh nhân mới và đặt lịch khám tức thời khi khách gọi đến hotline hoặc trực tiếp vào quầy lễ tân.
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
