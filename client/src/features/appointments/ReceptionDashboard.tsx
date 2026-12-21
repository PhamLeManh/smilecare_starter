import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import {
  Calendar,
  Clock,
  UserPlus,
  ArrowRight,
  PhoneIncoming,
  CalendarCheck,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { apiRequest } from '../../services/api';
import { UserAvatar } from '../../components/UserAvatar';
import { addDaysLocal, getLocalDateString } from '../../utils/date';

export const ReceptionDashboard: React.FC = () => {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState<any[]>([]);
  const [stats, setStats] = useState({
    todayTotal: 0,
    upcomingTotal: 0,
    checkedIn: 0,
    waiting: 0,
    completed: 0,
  });
  const [checkingInId, setCheckingInId] = useState<number | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const fetchAppointments = useCallback(async () => {
    const today = getLocalDateString();
    const endDate = addDaysLocal(60);
    try {
      const res = await apiRequest<any>(`/appointments?startDate=${today}&endDate=${endDate}`);
      const list = Array.isArray(res?.data?.data)
        ? res.data.data
        : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res)
        ? res
        : [];

      const activeList = list.filter((a: any) => a.status !== 'CANCELLED');
      const todayList = activeList.filter((a: any) => String(a.appointment_date).slice(0, 10) === today);

      setAppointments(activeList.slice(0, 8));
      setStats({
        todayTotal: todayList.length,
        upcomingTotal: activeList.length,
        checkedIn: todayList.filter((a: any) => a.status === 'CHECKED_IN' || a.status === 'IN_PROGRESS').length,
        waiting: activeList.filter((a: any) => a.status === 'CONFIRMED' || a.status === 'SCHEDULED').length,
        completed: todayList.filter((a: any) => a.status === 'COMPLETED').length,
      });
    } catch {
      setAppointments([]);
    }
  }, []);

  useEffect(() => {
    fetchAppointments();
  }, [fetchAppointments]);

  const handleQuickCheckIn = async (apt: any) => {
    setCheckingInId(apt.id);
    try {
      const res = await apiRequest<any>('/queue/check-in', {
        method: 'POST',
        body: JSON.stringify({
          appointmentId: apt.id,
          roomNumber: apt.room_number || undefined,
        }),
      });
      setBanner(res?.message || `Đã check-in bệnh nhân ${apt.patient_name} vào hàng chờ!`);
      await fetchAppointments();
      setTimeout(() => setBanner(null), 4000);
    } catch (err: any) {
      alert('Lỗi check-in: ' + (err.message || 'Không thể đưa vào hàng chờ'));
    } finally {
      setCheckingInId(null);
    }
  };

  const statCards = [
    { label: 'Lịch hẹn hôm nay', value: String(stats.todayTotal), change: `Tổng ${stats.upcomingTotal} lịch sắp tới`, color: '#0284c7' },
    { label: 'Chờ tiếp nhận / Check-in', value: String(stats.waiting), change: 'Lịch hẹn đã xác nhận', color: '#f59e0b' },
    { label: 'Đã check-in hôm nay', value: String(stats.checkedIn), change: 'Đang chờ / đang khám', color: '#0d9488' },
    { label: 'Đã hoàn tất hôm nay', value: String(stats.completed), change: 'Đã hoàn tất phiên khám', color: '#10b981' },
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

        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <button onClick={fetchAppointments} className="btn btn-secondary">
            <RefreshCw size={16} /> Làm Mới
          </button>
          <Link to="/reception/queue" className="btn btn-primary">
            <Clock size={16} /> Mở Bảng Hàng Chờ Trực Tiếp
          </Link>
          <Link to="/reception/patients" className="btn btn-secondary">
            <UserPlus size={16} /> Tiếp Nhận Tại Quầy
          </Link>
        </div>
      </div>

      {banner && (
        <div style={{ padding: '0.85rem 1rem', background: '#ecfdf5', color: '#065f46', borderRadius: '8px', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600 }}>
          <CheckCircle2 size={18} /> {banner}
        </div>
      )}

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
              Lịch Hẹn Mới &amp; Sắp Đến Khám
            </h2>
            <Link to="/reception/schedule" style={{ fontSize: '0.85rem', color: '#0284c7', fontWeight: 600 }}>
              Xem toàn viện <ArrowRight size={14} style={{ display: 'inline' }} />
            </Link>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {appointments.length === 0 ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                <CalendarCheck size={28} style={{ margin: '0 auto 0.5rem auto', color: '#94a3b8' }} />
                Chưa có lịch hẹn nào sắp đến
              </div>
            ) : (
              appointments.map((p) => {
                const canCheckIn = p.status === 'CONFIRMED' || p.status === 'SCHEDULED';
                return (
                  <div
                    key={p.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.85rem 1rem',
                      background: '#f8fafc',
                      borderRadius: '8px',
                      border: '1px solid #e2e8f0',
                      gap: '0.75rem',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                      <UserAvatar
                        name={p.patient_name || p.patientName}
                        src={p.patient_avatar_url}
                        size={38}
                      />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 700, color: '#0284c7', fontSize: '0.85rem' }}>
                            {String(p.appointment_date).slice(0, 10)} • {p.start_time?.slice(0, 5)}
                          </span>
                          <strong style={{ color: '#0f172a', fontSize: '0.93rem' }}>{p.patient_name || p.patientName}</strong>
                        </div>
                        <div style={{ fontSize: '0.8rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                          <span>{p.service_name || p.serviceName}</span>
                          <span>• BS: {p.dentist_name || p.dentistName}</span>
                        </div>
                      </div>
                    </div>

                    {canCheckIn ? (
                      <button
                        onClick={() => handleQuickCheckIn(p)}
                        disabled={checkingInId === p.id}
                        className="btn btn-outline"
                        style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem', flexShrink: 0 }}
                      >
                        {checkingInId === p.id ? 'Đang check-in...' : 'Check-in'}
                      </button>
                    ) : (
                      <span className="badge badge-info" style={{ flexShrink: 0 }}>
                        {p.status === 'CHECKED_IN' ? 'Đã check-in' : p.status === 'COMPLETED' ? 'Hoàn thành' : p.status}
                      </span>
                    )}
                  </div>
                );
              })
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
              <UserPlus size={16} /> Tạo Hồ Sơ Bệnh Nhân Mới &amp; Đặt Lịch
            </Link>
            <Link to="/reception/schedule" className="btn btn-secondary" style={{ justifyContent: 'center', padding: '0.75rem' }}>
              <Calendar size={16} /> Xem Toàn Bộ Lịch Hẹn Đã Đặt
            </Link>
            <Link to="/reception/billing" className="btn btn-outline" style={{ justifyContent: 'center', padding: '0.75rem' }}>
              Mở Quầy Thu Ngân &amp; Hóa Đơn (VietQR)
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
