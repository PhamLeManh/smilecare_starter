import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { Calendar, Activity, HeartHandshake, CheckCircle2, Clock, User, ArrowRight } from 'lucide-react';

export const DentistDashboard: React.FC = () => {
  const { user } = useAuth();

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>
            Bàn Khám Lâm Sàng — {user?.fullName || 'Bác Sĩ'}
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
            Chuyên khoa: <strong style={{ color: '#0d9488' }}>{user?.dentist?.specialty || 'Chỉnh nha & Implant'}</strong> • Phòng 201 • Ca làm việc: Sáng & Chiều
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
          <div style={{ fontSize: '2.25rem', fontWeight: 800, color: '#0d9488', margin: '0.25rem 0' }}>8</div>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>5 ca tái khám, 3 ca mới</div>
        </div>
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>Bệnh nhân chờ ngoài phòng</div>
          <div style={{ fontSize: '2.25rem', fontWeight: 800, color: '#f59e0b', margin: '0.25rem 0' }}>2</div>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Đã check-in tại quầy</div>
        </div>
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>Phác đồ đang theo dõi</div>
          <div style={{ fontSize: '2.25rem', fontWeight: 800, color: '#0284c7', margin: '0.25rem 0' }}>34</div>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Niềng răng & Implant nhiều buổi</div>
        </div>
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>Đã hoàn tất ca hôm nay</div>
          <div style={{ fontSize: '2.25rem', fontWeight: 800, color: '#10b981', margin: '0.25rem 0' }}>3</div>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Đã lưu bệnh án & kê đơn</div>
        </div>
      </div>

      {/* Patient Queue & Schedule for Doctor */}
      <div className="grid grid-cols-2 gap-6">
        <div className="glass-panel" style={{ padding: '1.75rem' }}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a', marginBottom: '1.25rem' }}>
            Hàng Chờ Vào Khám (Phòng 201)
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {[
              { num: 1, name: 'Hoàng Minh Tuấn', code: 'BN-2026-0042', status: 'SERVING', action: 'Đang trên ghế' },
              { num: 2, name: 'Đỗ Thùy Trang', code: 'BN-2026-0089', status: 'WAITING', action: 'Đang đợi gọi' },
              { num: 5, name: 'Trần Gia Hân', code: 'BN-2026-0104', status: 'WAITING', action: 'Đang đợi gọi' },
            ].map((p, idx) => (
              <div
                key={idx}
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
                  <span style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0d9488' }}>#{p.num}</span>
                  <div>
                    <strong style={{ color: '#0f172a' }}>{p.name}</strong>
                    <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{p.code}</div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  {p.status === 'SERVING' ? (
                    <Link to="/dentist/odontogram" className="btn btn-primary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}>
                      Xem Sơ Đồ Răng
                    </Link>
                  ) : (
                    <button className="btn btn-secondary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}>
                      Gọi Vào Khám
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Clinical Shortcuts */}
        <div className="glass-panel" style={{ padding: '1.75rem' }}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a', marginBottom: '1.25rem' }}>
            Nghiệp Vụ Lâm Sàng Nhanh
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
                <strong style={{ color: '#0f172a' }}>Sơ Đồ Răng Tương Tác FDI 32 Răng</strong>
                <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '0.2rem 0 0 0' }}>
                  Đánh dấu sâu răng, viêm tủy, răng sứ, implant trên 4 cung hàm trực quan.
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
                <strong style={{ color: '#0f172a' }}>Lập Kế Hoạch Điều Trị Nhiều Buổi</strong>
                <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '0.2rem 0 0 0' }}>
                  Lập phác đồ niềng răng, phục hình implant, dự toán chi phí và hẹn lịch đợt sau.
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
                <strong style={{ color: '#0f172a' }}>Ghi Nhận Chẩn Đoán & Kê Đơn Thuốc</strong>
                <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '0.2rem 0 0 0' }}>
                  Nhập triệu chứng, chẩn đoán ICD, kê đơn thuốc và hướng dẫn chăm sóc.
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
