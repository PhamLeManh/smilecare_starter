import React, { useState } from 'react';
import { Search, UserPlus, Phone, Calendar, Clock, CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';

export const ReceptionPatientsPage: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [showWalkInModal, setShowWalkInModal] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);

  const [patients, setPatients] = useState([
    { id: 1, code: 'BN-2026-0012', name: 'Lê Văn An', phone: '0908112233', gender: 'Nam', dob: '1990-02-14', lastVisit: '2026-10-20' },
    { id: 2, code: 'BN-2026-0033', name: 'Lê Minh Trí', phone: '0912345678', gender: 'Nam', dob: '2001-08-20', lastVisit: '2026-09-12' },
    { id: 3, code: 'BN-2026-0042', name: 'Hoàng Minh Tuấn', phone: '0933889900', gender: 'Nam', dob: '1985-11-05', lastVisit: '2026-10-20' },
    { id: 4, code: 'BN-2026-0089', name: 'Đỗ Thùy Trang', phone: '0988776655', gender: 'Nữ', dob: '1996-03-30', lastVisit: '2026-10-20' },
    { id: 5, code: 'BN-2026-0101', name: 'Nguyễn Bích Ngọc', phone: '0901234567', gender: 'Nữ', dob: '1998-05-12', lastVisit: '2026-09-15' },
  ]);

  const [walkInData, setWalkInData] = useState({
    fullName: '',
    phone: '',
    gender: 'Nữ',
    dob: '',
    address: '',
    doctor: 'ThS. BS. Nguyễn Hoàng Nam',
    service: 'Khám tổng quát & Lấy cao răng',
  });

  const handleWalkInSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newCode = `BN-2026-0${patients.length + 1}5`;
    const newP = {
      id: patients.length + 1,
      code: newCode,
      name: walkInData.fullName,
      phone: walkInData.phone,
      gender: walkInData.gender,
      dob: walkInData.dob || '1995-01-01',
      lastVisit: new Date().toISOString().slice(0, 10),
    };
    setPatients([newP, ...patients]);
    setShowWalkInModal(false);
    setSuccess(`Đã tạo hồ sơ bệnh nhân ${newP.name} (${newCode}) và xếp vào hàng chờ tiếp nhận!`);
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
            {filteredPatients.map((p) => (
              <tr key={p.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '1rem', fontWeight: 800, color: '#0284c7' }}>{p.code}</td>
                <td style={{ padding: '1rem', fontWeight: 700, color: '#0f172a' }}>{p.name}</td>
                <td style={{ padding: '1rem', color: '#475569' }}>{p.phone}</td>
                <td style={{ padding: '1rem' }}>{p.gender}</td>
                <td style={{ padding: '1rem', color: '#64748b' }}>{p.lastVisit}</td>
                <td style={{ padding: '1rem', textAlign: 'right' }}>
                  <Link to="/reception/queue" className="btn btn-outline" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}>
                    Check-in ngay
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Walk-in Registration Modal */}
      {showWalkInModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div className="glass-panel" style={{ width: '520px', padding: '2rem', background: '#fff' }}>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', marginBottom: '1.25rem' }}>
              Tiếp Nhận Bệnh Nhân Mới (Tại Quầy / Hotline)
            </h2>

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
                    <option value="Nữ">Nữ</option>
                    <option value="Nam">Nam</option>
                    <option value="Khác">Khác</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Bác sĩ chỉ định:</label>
                <select
                  className="form-select"
                  value={walkInData.doctor}
                  onChange={(e) => setWalkInData({ ...walkInData, doctor: e.target.value })}
                >
                  <option value="ThS. BS. Nguyễn Hoàng Nam">ThS. BS. Nguyễn Hoàng Nam (Chỉnh nha & Implant)</option>
                  <option value="BS. CKI. Lê Thị Mai Phương">BS. CKI. Lê Thị Mai Phương (Thẩm mỹ Răng sứ)</option>
                  <option value="ThS. BS. Trần Quốc Dũng">ThS. BS. Trần Quốc Dũng (Tiểu phẫu)</option>
                  <option value="BS. Đặng Hồng Phúc">BS. Đặng Hồng Phúc (Khám tổng quát)</option>
                </select>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
                <button type="button" onClick={() => setShowWalkInModal(false)} className="btn btn-secondary">
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary">
                  Tạo Hồ Sơ & Đưa Vào Hàng Chờ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
