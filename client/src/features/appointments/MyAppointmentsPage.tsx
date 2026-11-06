import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { apiRequest } from '../../services/api';
import { Calendar, Clock, User, CheckCircle2, XCircle, AlertTriangle, RefreshCw } from 'lucide-react';

export const MyAppointmentsPage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const [appointments, setAppointments] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Fallback demo appointments for initial view or when db is not running
  const mockAppointments = [
    {
      id: 1,
      appointment_code: 'LH-20261025-001',
      appointment_date: '2026-10-25',
      start_time: '09:00:00',
      end_time: '09:30:00',
      status: 'CONFIRMED',
      dentist_name: 'ThS. BS. Nguyễn Hoàng Nam',
      service_name: 'Khám Tổng Quát & Chụp X-Quang Panorex',
      booking_notes: 'Răng hàm dưới bên trái hơi nhức nhẹ khi uống nước lạnh',
    },
    {
      id: 2,
      appointment_code: 'LH-20261102-004',
      appointment_date: '2026-11-02',
      start_time: '14:30:00',
      end_time: '15:15:00',
      status: 'PENDING',
      dentist_name: 'BS. CKI. Lê Thị Mai Phương',
      service_name: 'Tẩy Trắng Răng Laser Whitening',
      booking_notes: '',
    },
  ];

  const fetchAppointments = async () => {
    if (!isAuthenticated) {
      setAppointments(mockAppointments);
      return;
    }
    setLoading(true);
    try {
      const data = await apiRequest<any[]>('/appointments');
      if (Array.isArray(data)) {
        setAppointments(data);
      } else {
        setAppointments([]);
      }
    } catch {
      setAppointments([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAppointments();
  }, [isAuthenticated]);

  const handleCancel = async (id: number) => {
    setMessage(null);
    setErrorMessage(null);
    try {
      await apiRequest(`/appointments/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'CANCELLED',
          reason: cancelReason || 'Bệnh nhân bận việc đột xuất',
        }),
      });
      setMessage('Đã hủy lịch hẹn thành công');
      setCancellingId(null);
      setCancelReason('');
      fetchAppointments();
    } catch (err: any) {
      setErrorMessage(err.message || 'Không thể hủy lịch hẹn');
      setCancellingId(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'CONFIRMED':
        return <span className="badge badge-success">Đã xác nhận</span>;
      case 'CHECKED_IN':
        return <span className="badge badge-info">Đã check-in (Đang chờ)</span>;
      case 'IN_PROGRESS':
        return <span className="badge badge-info">Đang khám</span>;
      case 'COMPLETED':
        return <span className="badge badge-success">Đã hoàn thành</span>;
      case 'CANCELLED':
        return <span className="badge badge-danger">Đã hủy</span>;
      case 'NO_SHOW':
        return <span className="badge badge-warning">Vắng mặt</span>;
      default:
        return <span className="badge badge-warning">Chờ xử lý</span>;
    }
  };

  return (
    <div className="container" style={{ padding: '3.5rem 1.5rem', maxWidth: '960px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.85rem', fontWeight: 800, color: '#0f172a' }}>Lịch Hẹn Của Tôi</h1>
          <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
            Quản lý các lượt hẹn khám, đổi giờ hoặc hủy lịch trước giờ khám
          </p>
        </div>

        <Link to="/booking" className="btn btn-primary">
          <Calendar size={16} /> Đặt Thêm Lịch Mới
        </Link>
      </div>

      {message && (
        <div style={{ padding: '0.85rem 1rem', background: '#ecfdf5', color: '#065f46', borderRadius: '8px', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <CheckCircle2 size={18} /> {message}
        </div>
      )}

      {errorMessage && (
        <div style={{ padding: '0.85rem 1rem', background: '#fef2f2', color: '#991b1b', borderRadius: '8px', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <AlertTriangle size={18} /> {errorMessage}
        </div>
      )}

      {appointments.length === 0 && !loading && (
        <div className="glass-panel" style={{ padding: '3.5rem 2rem', textAlign: 'center' }}>
          <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.25rem', color: '#64748b' }}>
            <Calendar size={32} />
          </div>
          <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.5rem' }}>
            Bạn chưa có lịch hẹn khám nào
          </h3>
          <p style={{ color: '#64748b', fontSize: '0.9rem', maxWidth: '420px', margin: '0 auto 1.5rem' }}>
            Hãy đặt lịch hẹn trực tuyến ngay để được đội ngũ bác sĩ chuyên khoa SmileCare kiểm tra và chăm sóc sức khỏe răng miệng tận tình.
          </p>
          <Link to="/booking" className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
            <Calendar size={16} /> Đặt Lịch Hẹn Mới Ngay
          </Link>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        {appointments.map((apt) => (
          <div key={apt.id} className="glass-panel" style={{ padding: '1.75rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
              <div>
                <span style={{ fontSize: '0.8rem', color: '#64748b' }}>MÃ LỊCH HẸN:</span>
                <span style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0d9488', marginLeft: '0.5rem' }}>
                  {apt.appointment_code}
                </span>
              </div>
              <div>{getStatusBadge(apt.status)}</div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', fontSize: '0.925rem', marginBottom: '1.25rem' }}>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '0.8rem' }}>Dịch vụ:</span>
                <strong style={{ color: '#0f172a' }}>{apt.service_name}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '0.8rem' }}>Bác sĩ khám:</span>
                <strong style={{ color: '#0f172a' }}>{apt.dentist_name}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '0.8rem' }}>Ngày khám:</span>
                <strong style={{ color: '#0f172a' }}>{apt.appointment_date}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '0.8rem' }}>Khung giờ:</span>
                <strong style={{ color: '#0d9488' }}>
                  {apt.start_time.slice(0, 5)} - {apt.end_time.slice(0, 5)}
                </strong>
              </div>
            </div>

            {apt.booking_notes && (
              <div style={{ background: '#f8fafc', padding: '0.75rem 1rem', borderRadius: '6px', fontSize: '0.85rem', color: '#475569', marginBottom: '1.25rem' }}>
                <strong>Ghi chú triệu chứng:</strong> {apt.booking_notes}
              </div>
            )}

            {apt.status === 'CONFIRMED' && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', borderTop: '1px solid #e2e8f0', paddingTop: '1rem' }}>
                {cancellingId === apt.id ? (
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Lý do hủy..."
                      style={{ width: '220px', padding: '0.4rem 0.65rem', fontSize: '0.85rem' }}
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                    />
                    <button onClick={() => handleCancel(apt.id)} className="btn btn-danger" style={{ padding: '0.4rem 0.85rem', fontSize: '0.85rem' }}>
                      Xác nhận hủy
                    </button>
                    <button onClick={() => setCancellingId(null)} className="btn btn-secondary" style={{ padding: '0.4rem 0.75rem', fontSize: '0.85rem' }}>
                      Đóng
                    </button>
                  </div>
                ) : (
                  <>
                    <Link to={`/booking?reschedule=${apt.id}`} className="btn btn-secondary" style={{ padding: '0.45rem 1rem', fontSize: '0.85rem' }}>
                      <RefreshCw size={14} /> Dời Giờ Khám
                    </Link>
                    <button onClick={() => setCancellingId(apt.id)} className="btn btn-secondary" style={{ padding: '0.45rem 1rem', fontSize: '0.85rem', color: '#ef4444' }}>
                      <XCircle size={14} /> Yêu Cầu Hủy Lịch
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
