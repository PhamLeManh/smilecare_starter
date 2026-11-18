import React, { useState, useEffect } from 'react';
import { Calendar, Clock, Plus, CalendarX } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../services/api';

interface ScheduleRow {
  id: number;
  time: string;
  doctor: string;
  patient: string;
  service: string;
  status: string;
}

export const ReceptionSchedulePage: React.FC = () => {
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [scheduleData, setScheduleData] = useState<ScheduleRow[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchSchedule = async () => {
      setLoading(true);
      try {
        const res = await apiRequest<any>(`/appointments?date=${selectedDate}`);
        const list = Array.isArray(res?.data?.data)
          ? res.data.data
          : Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res)
          ? res
          : [];

        const mapped: ScheduleRow[] = list.map((a: any) => ({
          id: a.id,
          time: `${a.start_time?.slice(0, 5) || ''} - ${a.end_time?.slice(0, 5) || ''}`,
          doctor: a.dentist_name || a.dentistName || 'Bác sĩ',
          patient: `${a.patient_name || a.patientName || 'Bệnh nhân'} (${a.patient_code || a.patientCode || ''})`,
          service: a.service_name || a.serviceName || 'Khám điều trị',
          status: a.status,
        }));
        setScheduleData(mapped);
      } catch {
        setScheduleData([]);
      } finally {
        setLoading(false);
      }
    };

    fetchSchedule();
  }, [selectedDate]);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>
            Lịch Khám Toàn Viện Theo Bác Sĩ & Ca Trực
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
            Điều phối ca trực của các ghế nha khoa và theo dõi tình trạng lịch khám
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <input
            type="date"
            className="form-input"
            style={{ width: 'auto' }}
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
          <Link to="/reception/patients" className="btn btn-primary">
            <Plus size={16} /> Đặt Lịch Tại Quầy
          </Link>
        </div>
      </div>

      <div className="glass-panel" style={{ padding: '1.75rem' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #cbd5e1', color: '#475569' }}>
              <th style={{ padding: '0.75rem 1rem' }}>Khung Giờ</th>
              <th style={{ padding: '0.75rem 1rem' }}>Bác Sĩ Phụ Trách</th>
              <th style={{ padding: '0.75rem 1rem' }}>Bệnh Nhân</th>
              <th style={{ padding: '0.75rem 1rem' }}>Dịch Vụ</th>
              <th style={{ padding: '0.75rem 1rem' }}>Trạng Thái</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
                  Đang tải lịch hẹn...
                </td>
              </tr>
            ) : scheduleData.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ textAlign: 'center', padding: '3.5rem 1rem', color: '#64748b' }}>
                  <CalendarX size={28} style={{ margin: '0 auto 0.75rem auto', color: '#94a3b8', display: 'block' }} />
                  Chưa có lịch hẹn nào trong ngày {selectedDate}.
                </td>
              </tr>
            ) : (
              scheduleData.map((row) => (
                <tr key={row.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '1rem', fontWeight: 700, color: '#0284c7' }}>{row.time}</td>
                  <td style={{ padding: '1rem', fontWeight: 600, color: '#0f172a' }}>{row.doctor}</td>
                  <td style={{ padding: '1rem' }}>{row.patient}</td>
                  <td style={{ padding: '1rem', color: '#475569' }}>{row.service}</td>
                  <td style={{ padding: '1rem' }}>
                    {row.status === 'COMPLETED' && <span className="badge badge-success">Đã hoàn thành</span>}
                    {row.status === 'IN_PROGRESS' && <span className="badge badge-info">Đang trong phòng</span>}
                    {row.status === 'CHECKED_IN' && <span className="badge badge-warning">Đã check-in</span>}
                    {row.status === 'CONFIRMED' && <span className="badge badge-neutral">Đã xác nhận</span>}
                    {row.status === 'PENDING' && <span className="badge badge-warning">Chờ xác nhận</span>}
                    {row.status === 'CANCELLED' && <span className="badge badge-danger">Đã hủy</span>}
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
