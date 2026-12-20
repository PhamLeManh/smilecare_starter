import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Award, GraduationCap, Clock, UserX, Search, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../../services/api';
import { UserAvatar } from '../../components/UserAvatar';

interface DentistItem {
  id: number;
  full_name: string;
  specialty?: string;
  license_number?: string;
  experience_years?: number;
  bio?: string;
  room_number?: string;
  consultation_fee?: number | string;
  completed_appointments?: number;
  avatar_url?: string;
}

export const DentistsPage: React.FC = () => {
  const [dentists, setDentists] = useState<DentistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSpecialty, setSelectedSpecialty] = useState('ALL');

  useEffect(() => {
    const fetchDentists = async () => {
      try {
        const res = await apiRequest<any>('/dentists?limit=100');
        const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        setDentists(list);
      } catch {
        setDentists([]);
      } finally {
        setLoading(false);
      }
    };
    fetchDentists();
  }, []);

  const specialties = useMemo(() => {
    const unique = Array.from(new Set(dentists.map((d) => d.specialty).filter(Boolean) as string[]));
    return ['ALL', ...unique];
  }, [dentists]);

  const filteredDentists = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return dentists.filter((doc) => {
      const matchSpec = selectedSpecialty === 'ALL' || doc.specialty === selectedSpecialty;
      if (!matchSpec) return false;
      if (!q) return true;
      return (
        doc.full_name.toLowerCase().includes(q) ||
        (doc.specialty && doc.specialty.toLowerCase().includes(q)) ||
        (doc.bio && doc.bio.toLowerCase().includes(q))
      );
    });
  }, [dentists, searchTerm, selectedSpecialty]);

  return (
    <div className="container" style={{ padding: '3.5rem 1.5rem' }}>
      <div style={{ textAlign: 'center', maxWidth: '720px', margin: '0 auto 2.5rem auto' }}>
        <h1 style={{ fontSize: '2.25rem', fontWeight: 800, color: '#0f172a' }}>Đội Ngũ Bác Sĩ Chuyên Khoa</h1>
        <p style={{ color: '#64748b', marginTop: '0.5rem', lineHeight: 1.6 }}>
          Chọn trực tiếp bác sĩ phù hợp chuyên khoa để xem lịch trống và đặt lịch khám tức thời.
        </p>
      </div>

      {/* Bộ lọc tìm kiếm & chuyên khoa */}
      {dentists.length > 0 && (
        <div className="glass-panel" style={{ padding: '1.1rem 1.35rem', marginBottom: '2rem', display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: '420px' }}>
            <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              className="form-input"
              style={{ paddingLeft: '2.4rem' }}
              placeholder="Tìm bác sĩ theo tên hoặc chuyên khoa..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>Chuyên khoa:</span>
            <select
              className="form-select"
              style={{ width: 'auto', minWidth: '210px' }}
              value={selectedSpecialty}
              onChange={(e) => setSelectedSpecialty(e.target.value)}
            >
              <option value="ALL">Tất cả chuyên khoa ({dentists.length})</option>
              {specialties.filter((s) => s !== 'ALL').map((spec) => (
                <option key={spec} value={spec}>{spec}</option>
              ))}
            </select>
          </div>
        </div>
      )}

      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>Đang tải danh sách bác sĩ...</div>
      ) : filteredDentists.length === 0 ? (
        <div className="glass-panel" style={{ textAlign: 'center', padding: '4rem 2rem', maxWidth: '600px', margin: '0 auto' }}>
          <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem auto', color: '#94a3b8' }}>
            <UserX size={32} />
          </div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.5rem' }}>
            {dentists.length === 0 ? 'Chưa có thông tin bác sĩ' : 'Không tìm thấy bác sĩ phù hợp'}
          </h2>
          <p style={{ color: '#64748b', fontSize: '0.9rem', lineHeight: 1.6 }}>
            {dentists.length === 0
              ? 'Hệ thống đang được cấu hình. Quản trị viên có thể vào trang Quản lý nhân sự để thêm và kích hoạt bác sĩ mới.'
              : 'Vui lòng thử lại với từ khóa hoặc chuyên khoa khác.'}
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
          {filteredDentists.map((doc) => (
            <div key={doc.id} className="glass-panel" style={{ padding: '2rem', display: 'flex', gap: '2rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <UserAvatar
                name={doc.full_name}
                src={doc.avatar_url}
                size={116}
                borderRadius="20px"
                fontSize="2.25rem"
              />

              <div style={{ flex: 1, minWidth: 'min(260px, 100%)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap', marginBottom: '0.3rem' }}>
                  <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a' }}>{doc.full_name}</h2>
                  {doc.room_number && <span className="badge badge-info">{doc.room_number}</span>}
                  <span className="badge badge-success" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                    <CheckCircle2 size={12} /> Làm việc T2 - CN
                  </span>
                </div>

                <div style={{ color: '#0d9488', fontWeight: 700, fontSize: '0.95rem', marginBottom: '0.75rem' }}>
                  {doc.specialty || 'Nha khoa tổng quát'}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.875rem', color: '#475569' }}>
                  {doc.experience_years != null && doc.experience_years > 0 && (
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
                  {doc.completed_appointments != null && doc.completed_appointments > 0 && (
                    <div style={{ fontSize: '0.82rem', color: '#0284c7', fontWeight: 600, marginTop: '0.15rem' }}>
                      Đã điều trị thành công {doc.completed_appointments} ca tại SmileCare
                    </div>
                  )}
                </div>
              </div>

              <div>
                <Link
                  to={`/booking?dentistId=${doc.id}`}
                  className="btn btn-primary"
                  style={{ padding: '0.75rem 1.5rem', fontSize: '0.95rem' }}
                >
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
