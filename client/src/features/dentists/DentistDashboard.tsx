import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import {
  Calendar,
  Activity,
  Clock,
  ArrowRight,
  RefreshCw,
  Megaphone,
  Play,
  CheckCircle2,
} from 'lucide-react';
import { apiRequest } from '../../services/api';
import { UserAvatar } from '../../components/UserAvatar';
import { addDaysLocal, getLocalDateString } from '../../utils/date';

export const DentistDashboard: React.FC = () => {
  const { user } = useAuth();
  const [queueItems, setQueueItems] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [banner, setBanner] = useState<string | null>(null);

  const fetchDoctorWork = useCallback(async () => {
    const today = getLocalDateString();
    const endDate = addDaysLocal(60);

    const [queueRes, aptRes] = await Promise.allSettled([
      apiRequest<any>('/queue/today'),
      apiRequest<any>(`/appointments?startDate=${today}&endDate=${endDate}`),
    ]);

    if (queueRes.status === 'fulfilled' && queueRes.value && Array.isArray(queueRes.value.queue)) {
      setQueueItems(queueRes.value.queue);
    } else {
      setQueueItems([]);
    }

    if (aptRes.status === 'fulfilled' && aptRes.value) {
      const list = Array.isArray(aptRes.value?.data?.data)
        ? aptRes.value.data.data
        : Array.isArray(aptRes.value?.data)
        ? aptRes.value.data
        : Array.isArray(aptRes.value)
        ? aptRes.value
        : [];
      setAppointments(list.filter((a: any) => a.status !== 'CANCELLED'));
    } else {
      setAppointments([]);
    }
  }, []);

  useEffect(() => {
    fetchDoctorWork();
  }, [fetchDoctorWork]);

  const handleQueueAction = async (queueId: number, action: 'call' | 'start-service' | 'complete', roomNumber?: string) => {
    try {
      const res = await apiRequest<any>(`/queue/${queueId}/${action}`, {
        method: 'PATCH',
        body: action === 'call' ? JSON.stringify({ roomNumber: roomNumber || user?.dentist?.room_number || 'Phòng 201' }) : undefined,
      });
      setBanner(res?.message || 'Cập nhật trạng thái khám thành công!');
      await fetchDoctorWork();
      setTimeout(() => setBanner(null), 3500);
    } catch (err: any) {
      alert('Lỗi: ' + (err.message || 'Không thể cập nhật trạng thái'));
    }
  };

  const todayStr = getLocalDateString();
  const todayAppointments = appointments.filter((a) => String(a.appointment_date).slice(0, 10) === todayStr);
  const upcomingAppointments = appointments.filter((a) => a.status === 'CONFIRMED' || a.status === 'SCHEDULED');

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>
            Bàn Khám Lâm Sàng — {user?.fullName || 'Bác Sĩ'}
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
            Chuyên khoa: <strong style={{ color: '#0d9488' }}>{user?.dentist?.specialty || 'Nha khoa tổng quát'}</strong>
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <button onClick={fetchDoctorWork} className="btn btn-secondary">
            <RefreshCw size={16} /> Làm Mới
          </button>
          <Link to="/dentist/odontogram" className="btn btn-primary">
            <Activity size={16} /> Mở Sơ Đồ Răng FDI (Odonto)
          </Link>
          <Link to="/dentist/encounters" className="btn btn-secondary">
            Bệnh Án Mới
          </Link>
        </div>
      </div>

      {banner && (
        <div style={{ padding: '0.85rem 1rem', background: '#ecfdf5', color: '#065f46', borderRadius: '8px', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600 }}>
          <CheckCircle2 size={18} /> {banner}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-4 gap-6" style={{ marginBottom: '2rem' }}>
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>Lịch hẹn hôm nay</div>
          <div style={{ fontSize: '2.25rem', fontWeight: 800, color: '#0d9488', margin: '0.25rem 0' }}>{todayAppointments.length}</div>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Lịch khám trong ngày</div>
        </div>
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>Lịch hẹn bệnh nhân đặt</div>
          <div style={{ fontSize: '2.25rem', fontWeight: 800, color: '#0284c7', margin: '0.25rem 0' }}>{upcomingAppointments.length}</div>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Chờ đến khám (hôm nay &amp; sắp tới)</div>
        </div>
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>Bệnh nhân chờ ngoài phòng</div>
          <div style={{ fontSize: '2.25rem', fontWeight: 800, color: '#f59e0b', margin: '0.25rem 0' }}>
            {queueItems.filter((q) => q.status === 'WAITING' || q.status === 'CALLED').length}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Đã check-in tại quầy</div>
        </div>
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>Đã hoàn tất ca hôm nay</div>
          <div style={{ fontSize: '2.25rem', fontWeight: 800, color: '#10b981', margin: '0.25rem 0' }}>
            {queueItems.filter((q) => q.status === 'COMPLETED').length}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Đã lưu bệnh án &amp; kê đơn</div>
        </div>
      </div>

      {/* Patient Appointments & Live Queue for Doctor */}
      <div className="grid grid-cols-2 gap-6" style={{ marginBottom: '2rem' }}>
        {/* Lịch hẹn được phân công */}
        <div className="glass-panel" style={{ padding: '1.75rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a' }}>
              Lịch Hẹn Được Phân Công ({appointments.length})
            </h2>
            <span style={{ fontSize: '0.8rem', color: '#0d9488', fontWeight: 600 }}>Tự động đồng bộ</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {appointments.length === 0 ? (
              <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: '#64748b' }}>
                <Calendar size={28} style={{ margin: '0 auto 0.5rem auto', color: '#94a3b8' }} />
                Chưa có lịch hẹn nào được đặt cho bác sĩ
              </div>
            ) : (
              appointments.slice(0, 8).map((apt) => (
                <div
                  key={apt.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                    padding: '0.9rem 1rem',
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                    <UserAvatar name={apt.patient_name} src={apt.patient_avatar_url} size={38} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.92rem' }}>
                        {apt.patient_name} <span style={{ color: '#64748b', fontWeight: 500, fontSize: '0.78rem' }}>({apt.patient_code})</span>
                      </div>
                      <div style={{ fontSize: '0.8rem', color: '#0284c7', fontWeight: 600 }}>
                        {String(apt.appointment_date).slice(0, 10)} • {apt.start_time?.slice(0, 5)} - {apt.end_time?.slice(0, 5)}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                        {apt.service_name} {apt.booking_notes ? `• "${apt.booking_notes}"` : ''}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0, flexWrap: 'wrap' }}>
                    <span
                      className={
                        apt.status === 'COMPLETED'
                          ? 'badge badge-success'
                          : apt.status === 'CHECKED_IN' || apt.status === 'IN_PROGRESS'
                          ? 'badge badge-warning'
                          : 'badge badge-info'
                      }
                    >
                      {apt.status === 'CHECKED_IN'
                        ? 'Đã check-in'
                        : apt.status === 'IN_PROGRESS'
                        ? 'Đang khám'
                        : apt.status === 'COMPLETED'
                        ? 'Hoàn thành'
                        : 'Đã đặt lịch'}
                    </span>
                    <Link
                      to={`/dentist/encounters?appointmentId=${apt.id}&patientId=${apt.patient_id}`}
                      className="btn btn-secondary"
                      style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem' }}
                    >
                      Bệnh Án
                    </Link>
                    <Link
                      to={`/dentist/odontogram?patientId=${apt.patient_id}`}
                      className="btn btn-secondary"
                      style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem' }}
                    >
                      Sơ Đồ Răng
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Hàng chờ vào khám */}
        <div className="glass-panel" style={{ padding: '1.75rem' }}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a', marginBottom: '1.25rem' }}>
            Hàng Chờ Vào Khám Hôm Nay
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {queueItems.length === 0 ? (
              <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: '#64748b' }}>
                <Clock size={28} style={{ margin: '0 auto 0.5rem auto', color: '#94a3b8' }} />
                Chưa có bệnh nhân nào được lễ tân check-in vào hàng chờ hôm nay
              </div>
            ) : (
              queueItems.map((p) => (
                <div
                  key={p.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                    padding: '1rem',
                    background: p.status === 'SERVING' ? '#f0fdfa' : '#f8fafc',
                    border: p.status === 'SERVING' ? '1.5px solid #0d9488' : '1px solid #e2e8f0',
                    borderRadius: '8px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <span style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0d9488' }}>#{p.queue_number}</span>
                    <UserAvatar name={p.patient_name} src={p.patient_avatar_url} size={36} fontSize="0.82rem" />
                    <div>
                      <strong style={{ color: '#0f172a' }}>{p.patient_name}</strong>
                      <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                        {p.patient_code} • {p.service_name || 'Khám nha khoa'}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
                    {p.status === 'WAITING' && (
                      <button
                        onClick={() => handleQueueAction(p.id, 'call', p.room_number)}
                        className="btn btn-primary"
                        style={{ padding: '0.35rem 0.7rem', fontSize: '0.8rem' }}
                      >
                        <Megaphone size={14} /> Gọi Vào
                      </button>
                    )}
                    {p.status === 'CALLED' && (
                      <button
                        onClick={() => handleQueueAction(p.id, 'start-service')}
                        className="btn btn-primary"
                        style={{ padding: '0.35rem 0.7rem', fontSize: '0.8rem', background: '#0d9488' }}
                      >
                        <Play size={14} /> Khám
                      </button>
                    )}
                    {p.status === 'SERVING' && (
                      <button
                        onClick={() => handleQueueAction(p.id, 'complete')}
                        className="btn btn-primary"
                        style={{ padding: '0.35rem 0.7rem', fontSize: '0.8rem', background: '#10b981' }}
                      >
                        <CheckCircle2 size={14} /> Xong
                      </button>
                    )}
                    <Link
                      to={`/dentist/encounters?patientId=${p.patient_id}${p.appointment_id ? `&appointmentId=${p.appointment_id}` : ''}`}
                      className="btn btn-secondary"
                      style={{ padding: '0.35rem 0.7rem', fontSize: '0.8rem' }}
                    >
                      Bệnh Án
                    </Link>
                    <Link
                      to={`/dentist/odontogram?patientId=${p.patient_id}`}
                      className="btn btn-secondary"
                      style={{ padding: '0.35rem 0.7rem', fontSize: '0.8rem' }}
                    >
                      Sơ Đồ Răng
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Lối tắt thao tác chuyên môn */}
      <div className="glass-panel" style={{ padding: '1.75rem' }}>
        <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a', marginBottom: '1.25rem' }}>
          Lối Tắt Thao Tác Chuyên Môn
        </h2>

        <div className="grid grid-cols-2 gap-4">
          <Link
            to="/dentist/odontogram"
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
              <strong style={{ color: '#0f172a' }}>Sơ Đồ Răng Trực Quan (FDI Odontogram)</strong>
              <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '0.2rem 0 0 0' }}>
                Ghi nhận tình trạng 32 răng người lớn: sâu răng, bọc sứ, trụ implant, mất răng.
              </p>
            </div>
            <ArrowRight size={18} color="#0d9488" />
          </Link>

          <Link
            to="/dentist/encounters"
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
              <strong style={{ color: '#0f172a' }}>Ghi Nhận Bệnh Án &amp; Kê Đơn Thuốc</strong>
              <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '0.2rem 0 0 0' }}>
                Chẩn đoán lâm sàng, chỉ định thủ thuật và xuất hóa đơn điều trị.
              </p>
            </div>
            <ArrowRight size={18} color="#0d9488" />
          </Link>
        </div>
      </div>
    </div>
  );
};
