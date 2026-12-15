import React, { useState, useEffect } from 'react';
import { Search, UserPlus, Phone, Calendar, CheckCircle2, UserX } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../services/api';
import { UserAvatar } from '../../components/UserAvatar';

interface PatientItem {
  id: number;
  code: string;
  name: string;
  avatarUrl?: string | null;
  phone: string;
  gender: string;
  dob?: string;
  lastVisit?: string;
}

export const ReceptionPatientsPage: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [showWalkInModal, setShowWalkInModal] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [patients, setPatients] = useState<PatientItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [availableDoctors, setAvailableDoctors] = useState<Array<{ id: number; full_name: string; specialty?: string }>>([]);

  const [walkInData, setWalkInData] = useState({
    fullName: '',
    phone: '',
    email: '',
    gender: 'FEMALE',
    dob: '',
    address: '',
    doctor: '',
    service: 'Khám tổng quát & Tư vấn',
  });

  const fetchPatients = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<any>('/patients');
      const list = Array.isArray(res?.data?.data)
        ? res.data.data
        : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res)
        ? res
        : [];
      const mapped = list.map((p: any) => ({
        id: p.id,
        code: p.patient_code || p.patientCode || `BN-${p.id}`,
        name: p.full_name || p.fullName || 'Bệnh nhân',
        avatarUrl: p.avatar_url || null,
        phone: p.phone || '—',
        gender: p.gender === 'MALE' ? 'Nam' : p.gender === 'FEMALE' ? 'Nữ' : 'Khác',
        dob: p.dob,
        lastVisit: p.last_visit || p.created_at?.slice(0, 10) || 'Mới tạo',
      }));
      setPatients(mapped);
    } catch {
      setPatients([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPatients();
    // Load real doctors from DB
    apiRequest<any>('/dentists').then((res) => {
      const list = Array.isArray(res?.data?.data)
        ? res.data.data
        : Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res)
        ? res
        : [];
      setAvailableDoctors(list);
      if (list.length > 0) {
        setWalkInData((prev) => ({ ...prev, doctor: list[0].full_name }));
      }
    }).catch(() => setAvailableDoctors([]));
  }, []);

  const handleWalkInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/patients/walk-in', {
        method: 'POST',
        body: JSON.stringify({
          fullName: walkInData.fullName,
          phone: walkInData.phone,
          email: walkInData.email.trim() || undefined,
          gender: walkInData.gender,
          dob: walkInData.dob || undefined,
          address: walkInData.address || undefined,
        }),
      });
      setShowWalkInModal(false);
      setSuccess(`Đã tạo hồ sơ bệnh nhân ${walkInData.fullName} thành công!`);
      fetchPatients();
    } catch (err: any) {
      alert(err.message || 'Không thể tạo hồ sơ bệnh nhân mới');
    }
    setTimeout(() => setSuccess(null), 4000);
  };

  const filteredPatients = patients.filter(
    (p) =>
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.phone.includes(searchTerm) ||
      p.code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>
            Tra Cứu Hồ Sơ & Tiếp Nhận Bệnh Nhân Tại Quầy
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
            Tìm kiếm theo Họ tên, Số điện thoại hoặc Mã bệnh nhân (BN-YYYY-XXXX)
          </p>
        </div>

        <button onClick={() => setShowWalkInModal(true)} className="btn btn-primary">
          <UserPlus size={16} /> Tạo Hồ Sơ Khách Vãng Lai / Hotline
        </button>
      </div>

      {success && (
        <div style={{ padding: '0.85rem 1rem', background: '#ecfdf5', color: '#065f46', borderRadius: '8px', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <CheckCircle2 size={18} /> {success}
        </div>
      )}

      {/* Search Input */}
      <div className="glass-panel" style={{ padding: '1.25rem', marginBottom: '1.5rem', display: 'flex', gap: '1rem', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <input
            type="text"
            className="form-input"
            style={{ paddingLeft: '2.5rem' }}
            placeholder="Nhập tên bệnh nhân, số điện thoại hoặc mã bệnh nhân để tìm kiếm..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <Search size={18} color="#94a3b8" style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)' }} />
        </div>
      </div>

      {/* Patient Table */}
      <div className="glass-panel" style={{ padding: '1.75rem' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #cbd5e1', color: '#475569' }}>
              <th style={{ padding: '0.75rem 1rem' }}>Mã BN</th>
              <th style={{ padding: '0.75rem 1rem' }}>Họ Và Tên</th>
              <th style={{ padding: '0.75rem 1rem' }}>Số Điện Thoại</th>
              <th style={{ padding: '0.75rem 1rem' }}>Giới Tính</th>
              <th style={{ padding: '0.75rem 1rem' }}>Lần Khám Gần Nhất</th>
              <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Thao Tác</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
                  Đang tải danh sách hồ sơ...
                </td>
              </tr>
            ) : filteredPatients.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: '3.5rem 1rem', color: '#64748b' }}>
                  <UserX size={28} style={{ margin: '0 auto 0.75rem auto', color: '#94a3b8', display: 'block' }} />
                  {searchTerm ? 'Không tìm thấy hồ sơ bệnh nhân nào khớp từ khóa.' : 'Chưa có hồ sơ bệnh nhân nào trong hệ thống.'}
                </td>
              </tr>
            ) : (
              filteredPatients.map((p) => (
                <tr key={p.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '1rem', fontWeight: 800, color: '#0d9488' }}>{p.code}</td>
                  <td style={{ padding: '1rem', fontWeight: 700, color: '#0f172a' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <UserAvatar name={p.name} src={p.avatarUrl} size={32} fontSize="0.78rem" />
                      <span>{p.name}</span>
                    </div>
                  </td>
                  <td style={{ padding: '1rem', color: '#475569' }}>{p.phone}</td>
                  <td style={{ padding: '1rem' }}>{p.gender}</td>
                  <td style={{ padding: '1rem', color: '#64748b' }}>{p.lastVisit}</td>
                  <td style={{ padding: '1rem', textAlign: 'right' }}>
                    <div style={{ display: 'inline-flex', gap: '0.5rem' }}>
                      <Link to={`/booking?patientId=${p.id}`} className="btn btn-outline" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}>
                        Đặt Lịch
                      </Link>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Walk-In Modal */}
      {showWalkInModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div className="glass-panel" style={{ width: '480px', padding: '2rem', background: '#fff' }}>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '1.25rem', color: '#0f172a' }}>
              Tạo Hồ Sơ Khách Vãng Lai / Gọi Điện
            </h3>

            <form onSubmit={handleWalkInSubmit}>
              <div className="form-group">
                <label className="form-label">Họ và tên bệnh nhân *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="VD: Trần Thị Lan"
                  value={walkInData.fullName}
                  onChange={(e) => setWalkInData({ ...walkInData, fullName: e.target.value })}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="form-group">
                  <label className="form-label">Số điện thoại *</label>
                  <input
                    type="tel"
                    className="form-input"
                    placeholder="0912..."
                    value={walkInData.phone}
                    onChange={(e) => setWalkInData({ ...walkInData, phone: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Giới tính</label>
                  <select
                    className="form-select"
                    value={walkInData.gender}
                    onChange={(e) => setWalkInData({ ...walkInData, gender: e.target.value })}
                  >
                    <option value="FEMALE">Nữ</option>
                    <option value="MALE">Nam</option>
                    <option value="OTHER">Khác</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Gmail bệnh nhân (để nhận thông báo lịch hẹn)</label>
                <input
                  type="email"
                  className="form-input"
                  placeholder="benhnhan@gmail.com"
                  value={walkInData.email}
                  onChange={(e) => setWalkInData({ ...walkInData, email: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Bác sĩ chỉ định (Nếu có):</label>
                <select
                  className="form-select"
                  value={walkInData.doctor}
                  onChange={(e) => setWalkInData({ ...walkInData, doctor: e.target.value })}
                >
                  <option value="">-- Chưa chỉ định bác sĩ --</option>
                  {availableDoctors.map((doc) => (
                    <option key={doc.id} value={doc.full_name}>
                      {doc.full_name} ({doc.specialty || 'Nha khoa'})
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
                <button type="button" onClick={() => setShowWalkInModal(false)} className="btn btn-secondary">
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary">
                  Tạo Hồ Sơ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
