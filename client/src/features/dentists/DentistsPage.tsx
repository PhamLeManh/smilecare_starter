import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Award, GraduationCap, Clock, UserX } from 'lucide-react';
import { apiRequest } from '../../services/api';

interface DentistItem {
  id: number;
  full_name: string;
  specialty?: string;
  license_number?: string;
  experience_years?: number;
  bio?: string;
  room_number?: string;
  avatar_url?: string;
}

export const DentistsPage: React.FC = () => {
  const [dentists, setDentists] = useState<DentistItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDentists = async () => {
      try {
        const res = await apiRequest<any>('/dentists');
        const list = Array.isArray(res?.data?.data)
          ? res.data.data
          : Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res)
          ? res
          : [];
        setDentists(list);
      } catch {
        setDentists([]);
      } finally {
        setLoading(false);
      }
    };
    fetchDentists();
  }, []);

  return (
    <div className="container" style={{ padding: '3.5rem 1.5rem' }}>
      <div style={{ textAlign: 'center', maxWidth: '720px', margin: '0 auto 3.5rem auto' }}>
        <h1 style={{ fontSize: '2.25rem', fontWeight: 800, color: '#0f172a' }}>Đội Ngũ Bác Sĩ Chuyên Khoa</h1>
        <p style={{ color: '#64748b', marginTop: '0.5rem', lineHeight: 1.6 }}>
          Các bác sĩ tại SmileCare không chỉ giỏi chuyên môn y khoa mà còn tận tâm lắng nghe, đồng hành cùng bạn trong từng giai đoạn điều trị.
        </p>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>Đang tải danh sách bác sĩ...</div>
      ) : dentists.length === 0 ? (
        <div className="glass-panel" style={{ textAlign: 'center', padding: '4rem 2rem', maxWidth: '600px', margin: '0 auto' }}>
          <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem auto', color: '#94a3b8' }}>
            <UserX size={32} />
          </div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.5rem' }}>
            Chưa có thông tin bác sĩ
          </h2>
          <p style={{ color: '#64748b', fontSize: '0.9rem', lineHeight: 1.6 }}>
            Hệ thống đang được cấu hình. Quản trị viên có thể vào trang Quản lý nhân sự để thêm bác sĩ mới.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          {dentists.map((doc) => (
            <div key={doc.id} className="glass-panel" style={{ padding: '2rem', display: 'flex', gap: '2rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <div
                style={{
                  width: '120px',
                  height: '120px',
                  borderRadius: '20px',
                  background: 'linear-gradient(135deg, #0d9488 0%, #0284c7 100%)',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '2.5rem',
                  fontWeight: 800,
                  boxShadow: '0 8px 20px rgba(13, 148, 136, 0.25)',
                  flexShrink: 0,
                }}
              >
                {doc.full_name ? doc.full_name.split(' ').slice(-1)[0][0] : 'BS'}
              </div>

              <div style={{ flex: 1, minWidth: '300px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.25rem' }}>
                  <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a' }}>{doc.full_name}</h2>
                  <span className="badge badge-info">{doc.room_number || 'SmileCare'}</span>
                </div>

                <div style={{ color: '#0d9488', fontWeight: 700, fontSize: '0.95rem', marginBottom: '0.75rem' }}>
                  {doc.specialty || 'Nha khoa tổng quát'}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.875rem', color: '#475569' }}>
                  {doc.experience_years && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <Clock size={16} color="#0d9488" /> <strong>Kinh nghiệm:</strong> {doc.experience_years} năm
                    </div>
                  )}
                  {doc.license_number && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <GraduationCap size={16} color="#0d9488" /> <strong>Chứng chỉ hành nghề:</strong> {doc.license_number}
                    </div>
                  )}
                  {doc.bio && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <Award size={16} color="#0d9488" /> <strong>Giới thiệu:</strong> {doc.bio}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <Link to="/booking" className="btn btn-primary" style={{ padding: '0.75rem 1.5rem', fontSize: '0.95rem' }}>
                  <Calendar size={18} /> Đặt Lịch Với Bác Sĩ
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
