import React, { useState } from 'react';
import { apiRequest } from '../../services/api';
import { UserPlus, Mail, ShieldCheck, CheckCircle2, Copy, KeyRound, Clock } from 'lucide-react';
import { UserRole } from '../../types/auth';

interface StaffItem {
  id: number;
  fullName: string;
  role: UserRole;
  employeeCode: string;
  email: string;
  phone: string;
  specialtyOrDept: string;
  status: 'ACTIVE' | 'PENDING_ACTIVATION';
}

export const AdminStaffPage: React.FC = () => {
  const [staffList, setStaffList] = useState<StaffItem[]>([
    {
      id: 1,
      fullName: 'ThS. BS. Nguyễn Hoàng Nam',
      role: 'DENTIST',
      employeeCode: 'BS-01',
      email: 'nam.dentist@smilecare.vn',
      phone: '0901234501',
      specialtyOrDept: 'Chỉnh nha & Implant',
      status: 'ACTIVE',
    },
    {
      id: 2,
      fullName: 'BS. CKI. Lê Thị Mai Phương',
      role: 'DENTIST',
      employeeCode: 'BS-02',
      email: 'phuong.dentist@smilecare.vn',
      phone: '0901234502',
      specialtyOrDept: 'Thẩm mỹ Răng sứ',
      status: 'ACTIVE',
    },
    {
      id: 3,
      fullName: 'Trần Thị Thu Thảo',
      role: 'RECEPTIONIST',
      employeeCode: 'LT-01',
      email: 'thao.reception@smilecare.vn',
      phone: '0901234511',
      specialtyOrDept: 'Bộ phận Lễ tân & Tiếp đón',
      status: 'ACTIVE',
    },
    {
      id: 4,
      fullName: 'Nguyễn Văn Tiến (Bác sĩ mới)',
      role: 'DENTIST',
      employeeCode: 'BS-05',
      email: 'tien.dentist@smilecare.vn',
      phone: '0901234505',
      specialtyOrDept: 'Nha khoa Trẻ em & Phục hình',
      status: 'PENDING_ACTIVATION',
    },
  ]);

  const [showModal, setShowModal] = useState(false);
  const [createdInvite, setCreatedInvite] = useState<{ token: string; link: string; email: string } | null>(null);
  const [formData, setFormData] = useState({
    role: 'DENTIST' as UserRole,
    employeeCode: '',
    fullName: '',
    email: '',
    phone: '',
    specialty: 'Chỉnh nha & Cấy ghép Implant',
    licenseNumber: 'CCHN-09988-HCM',
    department: 'RECEPTION',
  });
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await apiRequest<any>('/auth/invite-staff', {
        method: 'POST',
        body: JSON.stringify(formData),
      });

      setCreatedInvite({
        token: res.activationToken,
        link: res.activationLink,
        email: res.email,
      });

      // Add to list
      const newItem: StaffItem = {
        id: staffList.length + 1,
        fullName: formData.fullName,
        role: formData.role,
        employeeCode: formData.employeeCode,
        email: formData.email,
        phone: formData.phone,
        specialtyOrDept: formData.role === 'DENTIST' ? formData.specialty : formData.department,
        status: 'PENDING_ACTIVATION',
      };
      setStaffList([...staffList, newItem]);
    } catch {
      // Mock result if backend is offline
      const mockToken = 'mock_act_token_' + Math.random().toString(36).substring(2, 12);
      setCreatedInvite({
        token: mockToken,
        link: `http://localhost:5173/activate?token=${mockToken}`,
        email: formData.email,
      });

      const newItem: StaffItem = {
        id: staffList.length + 1,
        fullName: formData.fullName,
        role: formData.role,
        employeeCode: formData.employeeCode,
        email: formData.email,
        phone: formData.phone,
        specialtyOrDept: formData.role === 'DENTIST' ? formData.specialty : formData.department,
        status: 'PENDING_ACTIVATION',
      };
      setStaffList([...staffList, newItem]);
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>
            Quản Lý Tài Khoản Nhân Sự & Phân Quyền
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
            Cấp tài khoản Bác sĩ, Lễ tân và tạo liên kết kích hoạt bảo mật qua email (Token 48h)
          </p>
        </div>

        <button onClick={() => { setShowModal(true); setCreatedInvite(null); }} className="btn btn-primary">
          <UserPlus size={16} /> Thêm Bác Sĩ / Lễ Tân Mới
        </button>
      </div>

      {/* Staff Table */}
      <div className="glass-panel" style={{ padding: '1.75rem' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #cbd5e1', color: '#475569' }}>
              <th style={{ padding: '0.75rem 1rem' }}>Mã NV</th>
              <th style={{ padding: '0.75rem 1rem' }}>Họ Và Tên</th>
              <th style={{ padding: '0.75rem 1rem' }}>Vai Trò</th>
              <th style={{ padding: '0.75rem 1rem' }}>Chuyên Môn / Bộ Phận</th>
              <th style={{ padding: '0.75rem 1rem' }}>Email & Điện Thoại</th>
              <th style={{ padding: '0.75rem 1rem' }}>Trạng Thái</th>
            </tr>
          </thead>
          <tbody>
            {staffList.map((item) => (
              <tr key={item.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '1rem', fontWeight: 800, color: '#0f172a' }}>
                  {item.employeeCode}
                </td>
                <td style={{ padding: '1rem', fontWeight: 700, color: '#0f172a' }}>
                  {item.fullName}
                </td>
                <td style={{ padding: '1rem' }}>
                  {item.role === 'DENTIST' ? (
                    <span className="badge badge-info">👨‍⚕️ Bác Sĩ</span>
                  ) : item.role === 'RECEPTIONIST' ? (
                    <span className="badge badge-success">📋 Lễ Tân</span>
                  ) : (
                    <span className="badge badge-warning">Quản Trị</span>
                  )}
                </td>
                <td style={{ padding: '1rem', color: '#475569' }}>
                  {item.specialtyOrDept}
                </td>
                <td style={{ padding: '1rem', fontSize: '0.85rem' }}>
                  <div style={{ color: '#0f172a' }}>{item.email}</div>
                  <div style={{ color: '#64748b' }}>{item.phone}</div>
                </td>
                <td style={{ padding: '1rem' }}>
                  {item.status === 'ACTIVE' ? (
                    <span className="badge badge-success">Đang hoạt động</span>
                  ) : (
                    <span className="badge badge-warning">Chờ kích hoạt</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Modal: Invite Staff */}
      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div className="glass-panel" style={{ width: '560px', padding: '2rem', background: '#fff', maxHeight: '90vh', overflowY: 'auto' }}>
            <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.5rem' }}>
              Cấp Tài Khoản Bác Sĩ / Lễ Tân
            </h2>
            <p style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '1.5rem' }}>
              Quy trình: Admin nhập thông tin → Hệ thống sinh mã kích hoạt (48h) → Bác sĩ/Lễ tân mở link và tự đặt mật khẩu.
            </p>

            {createdInvite ? (
              <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '8px', padding: '1.25rem', marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#065f46', fontWeight: 700, marginBottom: '0.75rem' }}>
                  <CheckCircle2 size={18} /> Đã Tạo Tài Khoản & Mã Kích Hoạt Thành Công!
                </div>
                <div style={{ fontSize: '0.85rem', color: '#047857', marginBottom: '0.75rem' }}>
                  Email nhận: <strong>{createdInvite.email}</strong>
                </div>

                <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', padding: '0.75rem', borderRadius: '6px', fontSize: '0.8rem', wordBreak: 'break-all', marginBottom: '0.75rem' }}>
                  {createdInvite.link}
                </div>

                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button
                    onClick={() => copyToClipboard(createdInvite.link)}
                    className="btn btn-primary"
                    style={{ padding: '0.45rem 1rem', fontSize: '0.85rem' }}
                  >
                    <Copy size={14} /> {copied ? 'Đã sao chép liên kết!' : 'Sao Chép Link Kích Hoạt'}
                  </button>
                  <button
                    onClick={() => setShowModal(false)}
                    className="btn btn-secondary"
                    style={{ padding: '0.45rem 1rem', fontSize: '0.85rem' }}
                  >
                    Đóng
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit}>
                <div className="grid grid-cols-2 gap-4">
                  <div className="form-group">
                    <label className="form-label">Vai trò phân quyền *</label>
                    <select
                      className="form-select"
                      value={formData.role}
                      onChange={(e) => setFormData({ ...formData, role: e.target.value as UserRole })}
                    >
                      <option value="DENTIST">Bác sĩ Nha khoa</option>
                      <option value="RECEPTIONIST">Lễ tân phòng khám</option>
                      <option value="ADMIN">Quản trị viên phụ</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Mã nhân viên (Employee Code) *</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="VD: BS-08 hoặc LT-04"
                      value={formData.employeeCode}
                      onChange={(e) => setFormData({ ...formData, employeeCode: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Họ và tên *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="VD: BS. Nguyễn Văn B"
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="form-group">
                    <label className="form-label">Email công việc *</label>
                    <input
                      type="email"
                      className="form-input"
                      placeholder="name@smilecare.vn"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Số điện thoại</label>
                    <input
                      type="tel"
                      className="form-input"
                      placeholder="090..."
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    />
                  </div>
                </div>

                {formData.role === 'DENTIST' ? (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="form-group">
                      <label className="form-label">Chuyên môn sâu</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Chỉnh nha, Implant, Răng sứ..."
                        value={formData.specialty}
                        onChange={(e) => setFormData({ ...formData, specialty: e.target.value })}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Số chứng chỉ hành nghề</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="CCHN-..."
                        value={formData.licenseNumber}
                        onChange={(e) => setFormData({ ...formData, licenseNumber: e.target.value })}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="form-group">
                    <label className="form-label">Bộ phận</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Bộ phận Lễ tân & Chăm sóc khách hàng"
                      value={formData.department}
                      onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    />
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
                  <button type="button" onClick={() => setShowModal(false)} className="btn btn-secondary">
                    Hủy
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={loading}>
                    {loading ? 'Đang tạo token...' : 'Tạo Tài Khoản & Lấy Mã Kích Hoạt'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
