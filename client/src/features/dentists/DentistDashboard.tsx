import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { Calendar, Activity, Clock, User, ArrowRight, UserCheck } from 'lucide-react';
import { apiRequest } from '../../services/api';

export const DentistDashboard: React.FC = () => {
  const { user } = useAuth();
  const [queueItems, setQueueItems] = useState<any[]>([]);

  useEffect(() => {
    // Fetch queue for today
    apiRequest<any>('/queue/today')
      .then((res) => {
        if (res && Array.isArray(res.queue)) {
          setQueueItems(res.queue);
        } else {
          setQueueItems([]);
        }
      })
      .catch(() => setQueueItems([]));
  }, []);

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

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <Link to="/dentist/odontogram" className="btn btn-primary">
            <Activity size={16} /> Mở Sơ Đồ Răng FDI (Odonto)
          </Link>
          <Link to="/dentist/encounters" className="btn btn-secondary">
            Bệnh Án Mới
          </Link>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-6" style={{ marginBottom: '2rem' }}>
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>Lịch hẹn hôm nay</div>
          <div style={{ fontSize: '2.25rem', fontWeight: 800, color: '#0d9488', margin: '0.25rem 0' }}>{queueItems.length}</div>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Dữ liệu theo ca trực</div>
        </div>
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>Bệnh nhân chờ ngoài phòng</div>
          <div style={{ fontSize: '2.25rem', fontWeight: 800, color: '#f59e0b', margin: '0.25rem 0' }}>
            {queueItems.filter((q) => q.status === 'WAITING' || q.status === 'CALLED').length}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Đã check-in tại quầy</div>
        </div>
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>Phác đồ đang theo dõi</div>
          <div style={{ fontSize: '2.25rem', fontWeight: 800, color: '#0284c7', margin: '0.25rem 0' }}>0</div>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Lộ trình điều trị</div>
        </div>
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>Đã hoàn tất ca hôm nay</div>
          <div style={{ fontSize: '2.25rem', fontWeight: 800, color: '#10b981', margin: '0.25rem 0' }}>
            {queueItems.filter((q) => q.status === 'COMPLETED').length}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Đã lưu bệnh án & kê đơn</div>
        </div>
      </div>

      {/* Patient Queue & Schedule for Doctor */}
      <div className="grid grid-cols-2 gap-6">
        <div className="glass-panel" style={{ padding: '1.75rem' }}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a', marginBottom: '1.25rem' }}>
            Hàng Chờ Vào Khám
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {queueItems.length === 0 ? (
              <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: '#64748b' }}>
                <Clock size={28} style={{ margin: '0 auto 0.5rem auto', color: '#94a3b8' }} />
                Chưa có bệnh nhân nào trong hàng chờ
              </div>
            ) : (
              queueItems.map((p) => (
                <div
                  key={p.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '1rem',
                    background: p.status === 'SERVING' ? '#f0fdfa' : '#f8fafc',
                    border: p.status === 'SERVING' ? '1.5px solid #0d9488' : '1px solid #e2e8f0',
                    borderRadius: '8px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <span style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0d9488' }}>#{p.queue_number}</span>
                    <div>
                      <strong style={{ color: '#0f172a' }}>{p.patient_name}</strong>
                      <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{p.patient_code}</div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Link to="/dentist/odontogram" className="btn btn-primary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}>
                      Sơ Đồ Răng
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '1.75rem' }}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a', marginBottom: '1.25rem' }}>
            Lối Tắt Thao Tác Chuyên Môn
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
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
                <strong style={{ color: '#0f172a' }}>Ghi Nhận Bệnh Án & Kê Đơn Thuốc</strong>
                <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '0.2rem 0 0 0' }}>
                  Nhập chẩn đoán lâm sàng, thủ thuật đã thực hiện và kê đơn thuốc cho bệnh nhân.
                </p>
              </div>
              <ArrowRight size={18} color="#0d9488" />
            </Link>

            <Link
              to="/dentist/treatment-plans"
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
                <strong style={{ color: '#0f172a' }}>Kế Hoạch Điều Trị Nhiều Buổi</strong>
                <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '0.2rem 0 0 0' }}>
                  Lập phác đồ niềng răng, cấy implant theo từng giai đoạn và lịch tái khám.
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
