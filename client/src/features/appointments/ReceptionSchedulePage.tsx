import React, { useState } from 'react';
import { Calendar, Clock, User, Filter, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';

export const ReceptionSchedulePage: React.FC = () => {
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));

  const scheduleData = [
    { time: '08:00 - 08:30', doctor: 'ThS. BS. Nguyễn Hoàng Nam', patient: 'Lê Văn An (BN-0012)', service: 'Khám răng số 36', status: 'COMPLETED' },
    { time: '08:30 - 09:30', doctor: 'ThS. BS. Nguyễn Hoàng Nam', patient: 'Hoàng Minh Tuấn (BN-0042)', service: 'Cấy ghép Implant 26', status: 'IN_PROGRESS' },
    { time: '09:30 - 10:15', doctor: 'BS. CKI. Lê Thị Mai Phương', patient: 'Đỗ Thùy Trang (BN-0089)', service: 'Lấy dấu răng sứ Emax', status: 'CHECKED_IN' },
    { time: '10:00 - 10:45', doctor: 'ThS. BS. Trần Quốc Dũng', patient: 'Phạm Thành Long (BN-0112)', service: 'Nhổ răng khôn 38 Piezotome', status: 'CONFIRMED' },
    { time: '10:30 - 11:00', doctor: 'BS. Đặng Hồng Phúc', patient: 'Vũ Ngọc Hân (BN-0115)', service: 'Cạo vôi & Đánh bóng', status: 'CONFIRMED' },
    { time: '14:00 - 15:00', doctor: 'ThS. BS. Nguyễn Hoàng Nam', patient: 'Lê Minh Trí (BN-0033)', service: 'Tái khám niềng răng buổi 5', status: 'CONFIRMED' },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>
            Lịch Khám Toàn Viện Theo Bác Sĩ & Ca Trực
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
            Điều phối ca trực của 4 ghế nha khoa và theo dõi tình trạng kín lịch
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
            {scheduleData.map((row, idx) => (
              <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '1rem', fontWeight: 700, color: '#0284c7' }}>{row.time}</td>
                <td style={{ padding: '1rem', fontWeight: 600, color: '#0f172a' }}>{row.doctor}</td>
                <td style={{ padding: '1rem' }}>{row.patient}</td>
                <td style={{ padding: '1rem', color: '#475569' }}>{row.service}</td>
                <td style={{ padding: '1rem' }}>
                  {row.status === 'COMPLETED' && <span className="badge badge-success">Đã hoàn thành</span>}
                  {row.status === 'IN_PROGRESS' && <span className="badge badge-info">Đang trong phòng</span>}
                  {row.status === 'CHECKED_IN' && <span className="badge badge-warning">Đã check-in</span>}
                  {row.status === 'CONFIRMED' && <span className="badge badge-neutral">Đã xác nhận</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
