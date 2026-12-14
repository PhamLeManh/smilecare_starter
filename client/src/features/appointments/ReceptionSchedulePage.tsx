import React, { useState, useEffect, useCallback } from 'react';
import { CalendarX, Plus, CheckCircle2, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../services/api';
import { UserAvatar } from '../../components/UserAvatar';
import { addDaysLocal, getLocalDateString } from '../../utils/date';

interface ScheduleRow {
  id: number;
  appointmentCode: string;
  date: string;
  time: string;
  doctor: string;
  doctorAvatar?: string | null;
  roomNumber?: string | null;
  patient: string;
  patientCode: string;
  patientPhone?: string;
  patientAvatar?: string | null;
  service: string;
  status: string;
}

export const ReceptionSchedulePage: React.FC = () => {
  const [viewMode, setViewMode] = useState<'UPCOMING' | 'BY_DATE'>('UPCOMING');
  const [selectedDate, setSelectedDate] = useState(getLocalDateString());
  const [scheduleData, setScheduleData] = useState<ScheduleRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [checkingInId, setCheckingInId] = useState<number | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const fetchSchedule = useCallback(async () => {
    setLoading(true);
    try {
      const today = getLocalDateString();
      const query =
        viewMode === 'BY_DATE'
          ? `/appointments?date=${selectedDate}`
          : `/appointments?startDate=${today}&endDate=${addDaysLocal(60)}`;
      const res = await apiRequest<any>(query);
      const list = Array.isArray(res?.data?.data)
        ? res.data.data
        : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res)
        ? res
        : [];

      const mapped: ScheduleRow[] = list.map((a: any) => ({
        id: a.id,
        appointmentCode: a.appointment_code || '',
        date: String(a.appointment_date || '').slice(0, 10),
        time: `${a.start_time?.slice(0, 5) || ''} - ${a.end_time?.slice(0, 5) || ''}`,
        doctor: a.dentist_name || a.dentistName || 'Bác sĩ',
        doctorAvatar: a.dentist_avatar_url || null,
        roomNumber: a.room_number || null,
        patient: a.patient_name || a.patientName || 'Bệnh nhân',
        patientCode: a.patient_code || a.patientCode || '',
        patientPhone: a.patient_phone || '',
        patientAvatar: a.patient_avatar_url || null,
        service: a.service_name || a.serviceName || 'Khám điều trị',
        status: a.status,
      }));
      setScheduleData(mapped);
    } catch {
      setScheduleData([]);
    } finally {
      setLoading(false);
    }
  }, [viewMode, selectedDate]);

  useEffect(() => {
    fetchSchedule();
  }, [fetchSchedule]);

  const handleCheckIn = async (row: ScheduleRow) => {
    setCheckingInId(row.id);
    try {
      const res = await apiRequest<any>('/queue/check-in', {
        method: 'POST',
        body: JSON.stringify({
          appointmentId: row.id,
          roomNumber: row.roomNumber || undefined,
        }),
      });
      setBanner(res?.message || `Đã check-in ${row.patient} vào hàng chờ!`);
      await fetchSchedule();
      setTimeout(() => setBanner(null), 4000);
    } catch (err: any) {
      alert('Lỗi check-in: ' + (err.message || 'Không thể check-in'));
    } finally {
      setCheckingInId(null);
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>
            Lịch Khám Toàn Viện Theo Bác Sĩ &amp; Ca Trực
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
            Theo dõi tất cả lịch hẹn bệnh nhân vừa đặt (hôm nay và các ngày sắp tới) và check-in vào hàng chờ
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            onClick={() => setViewMode('UPCOMING')}
            className={viewMode === 'UPCOMING' ? 'btn btn-primary' : 'btn btn-secondary'}
            style={{ padding: '0.5rem 0.9rem', fontSize: '0.85rem' }}
          >
            Tất Cả Sắp Tới
          </button>
          <button
            onClick={() => setViewMode('BY_DATE')}
            className={viewMode === 'BY_DATE' ? 'btn btn-primary' : 'btn btn-secondary'}
            style={{ padding: '0.5rem 0.9rem', fontSize: '0.85rem' }}
          >
            Theo Ngày
          </button>
          {viewMode === 'BY_DATE' && (
            <input
              type="date"
              className="form-input"
              style={{ width: 'auto' }}
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
          )}
          <button onClick={fetchSchedule} className="btn btn-secondary" style={{ padding: '0.5rem 0.85rem' }}>
            <RefreshCw size={15} />
          </button>
          <Link to="/reception/patients" className="btn btn-primary">
            <Plus size={16} /> Đặt Lịch Tại Quầy
          </Link>
        </div>
      </div>

      {banner && (
        <div style={{ padding: '0.85rem 1rem', background: '#ecfdf5', color: '#065f46', borderRadius: '8px', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600 }}>
          <CheckCircle2 size={18} /> {banner}
        </div>
      )}

      <div className="glass-panel" style={{ padding: '1.75rem', overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #cbd5e1', color: '#475569' }}>
              <th style={{ padding: '0.75rem 1rem' }}>Ngày &amp; Giờ</th>
              <th style={{ padding: '0.75rem 1rem' }}>Bác Sĩ Phụ Trách</th>
              <th style={{ padding: '0.75rem 1rem' }}>Bệnh Nhân</th>
              <th style={{ padding: '0.75rem 1rem' }}>Dịch Vụ</th>
              <th style={{ padding: '0.75rem 1rem' }}>Trạng Thái</th>
              <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Thao Tác</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
                  Đang tải lịch hẹn...
                </td>
              </tr>
            ) : scheduleData.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: '3.5rem 1rem', color: '#64748b' }}>
                  <CalendarX size={28} style={{ margin: '0 auto 0.75rem auto', color: '#94a3b8', display: 'block' }} />
                  {viewMode === 'BY_DATE'
                    ? `Chưa có lịch hẹn nào trong ngày ${selectedDate}.`
                    : 'Chưa có lịch hẹn nào sắp tới.'}
                </td>
              </tr>
            ) : (
              scheduleData.map((row) => (
                <tr key={row.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '1rem' }}>
                    <div style={{ fontWeight: 700, color: '#0284c7' }}>{row.time}</div>
                    <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{row.date} • {row.appointmentCode}</div>
                  </td>
                  <td style={{ padding: '1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <UserAvatar name={row.doctor} src={row.doctorAvatar} size={34} fontSize="0.8rem" />
                      <div>
                        <div style={{ fontWeight: 600, color: '#0f172a' }}>{row.doctor}</div>
                        {row.roomNumber && <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{row.roomNumber}</div>}
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <UserAvatar name={row.patient} src={row.patientAvatar} size={34} fontSize="0.8rem" />
                      <div>
                        <div style={{ fontWeight: 600, color: '#0f172a' }}>{row.patient}</div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                          {row.patientCode}{row.patientPhone ? ` • ${row.patientPhone}` : ''}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '1rem', color: '#475569' }}>{row.service}</td>
                  <td style={{ padding: '1rem' }}>
                    {row.status === 'COMPLETED' && <span className="badge badge-success">Đã hoàn thành</span>}
                    {row.status === 'IN_PROGRESS' && <span className="badge badge-info">Đang trong phòng</span>}
                    {row.status === 'CHECKED_IN' && <span className="badge badge-warning">Đã check-in</span>}
                    {row.status === 'CONFIRMED' && <span className="badge badge-info">Đã xác nhận</span>}
                    {row.status === 'SCHEDULED' && <span className="badge badge-neutral">Đã lên lịch</span>}
                    {row.status === 'CANCELLED' && <span className="badge badge-danger">Đã hủy</span>}
                  </td>
                  <td style={{ padding: '1rem', textAlign: 'right' }}>
                    {(row.status === 'CONFIRMED' || row.status === 'SCHEDULED') && (
                      <button
                        onClick={() => handleCheckIn(row)}
                        disabled={checkingInId === row.id}
                        className="btn btn-outline"
                        style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                      >
                        {checkingInId === row.id ? 'Đang check-in...' : 'Check-in'}
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
