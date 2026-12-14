import React, { useState, useEffect, useCallback } from 'react';
import { apiRequest } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { UserAvatar } from '../../components/UserAvatar';
import {
  UserPlus, CheckCircle2, Copy, Pencil, Trash2, Lock, Unlock, X, Save, AlertTriangle, Mail,
} from 'lucide-react';
import { UserRole } from '../../types/auth';

interface StaffItem {
  id: number;
  full_name: string;
  avatar_url?: string | null;
  role_code: UserRole;
  role_name: string;
  employee_code: string;
  email: string;
  phone: string;
  specialty: string | null;
  department: string | null;
  status: 'ACTIVE' | 'PENDING_ACTIVATION' | 'SUSPENDED';
  is_active: number;
}

const ROLE_LABEL: Record<string, string> = {
  DENTIST: '👨‍⚕️ Bác Sĩ',
  RECEPTIONIST: '📋 Lễ Tân',
  ADMIN: '🛡️ Quản Trị',
};
const ROLE_BADGE: Record<string, string> = {
  DENTIST: 'badge badge-info',
  RECEPTIONIST: 'badge badge-success',
  ADMIN: 'badge badge-warning',
};

export const AdminStaffPage: React.FC = () => {
  const { user } = useAuth();
  // ── Danh sách nhân sự ──────────────────────────────────────────────
  const [staffList, setStaffList] = useState<StaffItem[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  // ── Modal Mời nhân viên mới ────────────────────────────────────────
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [createdInvite, setCreatedInvite] = useState<{
    token: string;
    link: string;
    email: string;
    emailSent?: boolean;
    emailError?: string;
  } | null>(null);
  const [resendingId, setResendingId] = useState<number | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'warning'; text: string } | null>(null);
  const [inviteForm, setInviteForm] = useState({
    role: 'DENTIST' as UserRole,
    employeeCode: '',
    fullName: '',
    email: '',
    phone: '',
    specialty: '',
    licenseNumber: '',
    department: '',
  });
  const [inviteLoading, setInviteLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  // ── Modal Sửa nhân viên ────────────────────────────────────────────
  const [editTarget, setEditTarget] = useState<StaffItem | null>(null);
  const [editForm, setEditForm] = useState({ fullName: '', phone: '', specialty: '', department: '' });
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // ── Modal Xác nhận xóa ─────────────────────────────────────────────
  const [deleteTarget, setDeleteTarget] = useState<StaffItem | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // ── Tải danh sách nhân sự từ API ───────────────────────────────────
  const fetchStaff = useCallback(async () => {
    setListLoading(true);
    setListError(null);
    try {
      const data = await apiRequest<StaffItem[]>('/auth/users');
      setStaffList(data);
    } catch (err: any) {
      setListError(err.message || 'Không thể tải danh sách nhân sự');
    } finally {
      setListLoading(false);
    }
  }, []);

  useEffect(() => { fetchStaff(); }, [fetchStaff]);

  // ── Mời nhân viên mới ──────────────────────────────────────────────
  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteLoading(true);
    try {
      const res = await apiRequest<any>('/auth/invite-staff', {
        method: 'POST',
        body: JSON.stringify(inviteForm),
      });
      setCreatedInvite({
        token: res.activationToken,
        link: res.activationLink,
        email: res.email,
        emailSent: res.emailSent,
        emailError: res.emailError,
      });
      setInviteForm({
        role: 'DENTIST',
        employeeCode: '',
        fullName: '',
        email: '',
        phone: '',
        specialty: '',
        licenseNumber: '',
        department: '',
      });
      await fetchStaff();
    } catch (err: any) {
      alert('Lỗi: ' + (err.message || 'Không thể tạo tài khoản'));
    } finally {
      setInviteLoading(false);
    }
  };

  // ── Gửi lại email kích hoạt ────────────────────────────────────────
  const handleResendActivation = async (item: StaffItem) => {
    setResendingId(item.id);
    try {
      const res = await apiRequest<any>(`/auth/users/${item.id}/resend-activation`, {
        method: 'POST',
      });
      if (res.emailSent) {
        setBanner({
          type: 'success',
          text: `Đã gửi lại liên kết kích hoạt tài khoản tới Gmail: ${res.email}`,
        });
      } else {
        setBanner({
          type: 'warning',
          text: `Đã tạo liên kết kích hoạt mới cho ${item.full_name} nhưng chưa gửi được qua SMTP (${res.emailError || 'lỗi SMTP'}).`,
        });
      }
      setTimeout(() => setBanner(null), 5000);
    } catch (err: any) {
      alert('Lỗi: ' + (err.message || 'Không thể gửi lại email kích hoạt'));
    } finally {
      setResendingId(null);
    }
  };

  // ── Khóa / Mở khóa tài khoản ──────────────────────────────────────
  const handleToggleStatus = async (item: StaffItem) => {
    const newStatus = item.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
    const label = newStatus === 'SUSPENDED' ? 'khóa' : 'mở khóa';
    if (!window.confirm(`Bạn có chắc muốn ${label} tài khoản của ${item.full_name}?`)) return;
    try {
      await apiRequest(`/auth/users/${item.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus }),
      });
      await fetchStaff();
    } catch (err: any) {
      alert('Lỗi: ' + (err.message || 'Không thể thay đổi trạng thái'));
    }
  };

  // ── Mở modal sửa ───────────────────────────────────────────────────
  const openEdit = (item: StaffItem) => {
    setEditTarget(item);
    setEditForm({
      fullName: item.full_name,
      phone: item.phone || '',
      specialty: item.specialty || '',
      department: item.department || '',
    });
    setEditError(null);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setEditLoading(true);
    setEditError(null);
    try {
      await apiRequest(`/auth/users/${editTarget.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          fullName: editForm.fullName,
          phone: editForm.phone || undefined,
          specialty: editTarget.role_code === 'DENTIST' ? editForm.specialty : undefined,
          department: editTarget.role_code !== 'DENTIST' ? editForm.department : undefined,
        }),
      });
      setEditTarget(null);
      await fetchStaff();
    } catch (err: any) {
      setEditError(err.message || 'Không thể cập nhật thông tin');
    } finally {
      setEditLoading(false);
    }
  };

  // ── Xóa tài khoản ─────────────────────────────────────────────────
  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      await apiRequest(`/auth/users/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      await fetchStaff();
    } catch (err: any) {
      alert('Lỗi: ' + (err.message || 'Không thể xóa tài khoản'));
    } finally {
      setDeleteLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  // ── Render ─────────────────────────────────────────────────────────
  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>
            Quản Lý Tài Khoản Nhân Sự & Phân Quyền
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
            Cấp tài khoản Bác sĩ, Lễ tân và tự động gửi liên kết kích hoạt bảo mật về Gmail (hiệu lực 48h)
          </p>
        </div>
        <button onClick={() => { setShowInviteModal(true); setCreatedInvite(null); }} className="btn btn-primary">
          <UserPlus size={16} /> Thêm Bác Sĩ / Lễ Tân Mới
        </button>
      </div>

      {banner && (
        <div
          style={{
            background: banner.type === 'success' ? '#ecfdf5' : '#fffbeb',
            border: `1px solid ${banner.type === 'success' ? '#a7f3d0' : '#fde68a'}`,
            color: banner.type === 'success' ? '#065f46' : '#92400e',
            padding: '0.85rem 1.25rem',
            borderRadius: '10px',
            marginBottom: '1.25rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontWeight: 600,
            fontSize: '0.9rem',
          }}
        >
          <CheckCircle2 size={18} /> {banner.text}
        </div>
      )}

      {/* Staff Table */}
      <div className="glass-panel" style={{ padding: '1.75rem' }}>
        {listLoading ? (
          <p style={{ textAlign: 'center', color: '#64748b', padding: '2rem' }}>Đang tải danh sách nhân sự...</p>
        ) : listError ? (
          <p style={{ textAlign: 'center', color: '#ef4444', padding: '2rem' }}>{listError}</p>
        ) : staffList.length === 0 ? (
          <p style={{ textAlign: 'center', color: '#64748b', padding: '2rem' }}>
            Chưa có nhân sự nào. Hãy thêm Bác sĩ hoặc Lễ tân đầu tiên.
          </p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #cbd5e1', color: '#475569' }}>
                <th style={{ padding: '0.75rem 1rem' }}>Mã NV</th>
                <th style={{ padding: '0.75rem 1rem' }}>Họ Và Tên</th>
                <th style={{ padding: '0.75rem 1rem' }}>Vai Trò</th>
                <th style={{ padding: '0.75rem 1rem' }}>Chuyên Môn / Bộ Phận</th>
                <th style={{ padding: '0.75rem 1rem' }}>Email & Điện Thoại</th>
                <th style={{ padding: '0.75rem 1rem' }}>Trạng Thái</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>Thao Tác</th>
              </tr>
            </thead>
            <tbody>
              {staffList.map((item) => (
                <tr key={item.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '1rem', fontWeight: 800, color: '#0f172a' }}>
                    {item.employee_code || '—'}
                  </td>
                  <td style={{ padding: '1rem', fontWeight: 700, color: '#0f172a' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <UserAvatar name={item.full_name} src={item.avatar_url} size={34} fontSize="0.8rem" />
                      <span>{item.full_name}</span>
                    </div>
                  </td>
                  <td style={{ padding: '1rem' }}>
                    <span className={ROLE_BADGE[item.role_code] || 'badge'}>
                      {ROLE_LABEL[item.role_code] || item.role_code}
                    </span>
                  </td>
                  <td style={{ padding: '1rem', color: '#475569' }}>
                    {item.specialty || item.department || '—'}
                  </td>
                  <td style={{ padding: '1rem', fontSize: '0.85rem' }}>
                    <div style={{ color: '#0f172a' }}>{item.email}</div>
                    <div style={{ color: '#64748b' }}>{item.phone || '—'}</div>
                  </td>
                  <td style={{ padding: '1rem' }}>
                    {item.status === 'ACTIVE' ? (
                      <span className="badge badge-success">Đang hoạt động</span>
                    ) : item.status === 'PENDING_ACTIVATION' ? (
                      <span className="badge badge-warning">Chờ kích hoạt</span>
                    ) : (
                      <span className="badge" style={{ background: '#fee2e2', color: '#dc2626' }}>Đã khóa</span>
                    )}
                  </td>
                  <td style={{ padding: '1rem', textAlign: 'center' }}>
                    <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'center' }}>
                      {/* Nút Sửa */}
                      <button
                        onClick={() => openEdit(item)}
                        title="Sửa thông tin"
                        style={{ background: '#eff6ff', border: 'none', borderRadius: '6px', padding: '6px 8px', cursor: 'pointer', color: '#3b82f6' }}
                      >
                        <Pencil size={15} />
                      </button>

                      {/* Nút Gửi lại link kích hoạt qua Gmail */}
                      {item.status === 'PENDING_ACTIVATION' && (
                        <button
                          onClick={() => handleResendActivation(item)}
                          disabled={resendingId === item.id}
                          title="Gửi lại link kích hoạt qua Gmail"
                          style={{ background: '#ecfdf5', border: 'none', borderRadius: '6px', padding: '6px 8px', cursor: 'pointer', color: '#0d9488' }}
                        >
                          <Mail size={15} />
                        </button>
                      )}

                      {/* Nút Khóa / Mở khóa */}
                      {item.status !== 'PENDING_ACTIVATION' && item.id !== user?.id && (
                        <button
                          onClick={() => handleToggleStatus(item)}
                          title={item.status === 'SUSPENDED' ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}
                          style={{
                            background: item.status === 'SUSPENDED' ? '#f0fdf4' : '#fff7ed',
                            border: 'none', borderRadius: '6px', padding: '6px 8px', cursor: 'pointer',
                            color: item.status === 'SUSPENDED' ? '#16a34a' : '#f97316',
                          }}
                        >
                          {item.status === 'SUSPENDED' ? <Unlock size={15} /> : <Lock size={15} />}
                        </button>
                      )}

                      {/* Nút Xóa */}
                      {item.id !== user?.id && (
                        <button
                          onClick={() => setDeleteTarget(item)}
                          title="Xóa tài khoản"
                          style={{ background: '#fef2f2', border: 'none', borderRadius: '6px', padding: '6px 8px', cursor: 'pointer', color: '#ef4444' }}
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* ── Modal: Mời nhân viên mới ──────────────────────────────── */}
      {showInviteModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div className="glass-panel" style={{ width: '560px', padding: '2rem', background: '#fff', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
              <div>
                <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.25rem' }}>
                  Cấp Tài Khoản Bác Sĩ / Lễ Tân
                </h2>
                <p style={{ fontSize: '0.85rem', color: '#64748b' }}>
                  Admin nhập thông tin → Hệ thống tạo tài khoản (48h) &amp; gửi link kích hoạt về Gmail để nhân viên tự đặt mật khẩu.
                </p>
              </div>
              <button onClick={() => setShowInviteModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}>
                <X size={20} />
              </button>
            </div>

            {createdInvite ? (
              <div
                style={{
                  background: createdInvite.emailSent ? '#ecfdf5' : '#fffbeb',
                  border: `1px solid ${createdInvite.emailSent ? '#a7f3d0' : '#fde68a'}`,
                  borderRadius: '8px',
                  padding: '1.25rem',
                  marginBottom: '1.5rem',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    color: createdInvite.emailSent ? '#065f46' : '#92400e',
                    fontWeight: 700,
                    marginBottom: '0.75rem',
                  }}
                >
                  <CheckCircle2 size={18} />
                  {createdInvite.emailSent
                    ? 'Đã Tạo Tài Khoản & Gửi Link Kích Hoạt Về Gmail!'
                    : 'Đã Tạo Tài Khoản (Chưa Gửi Được Gmail Tự Động)'}
                </div>
                <div style={{ fontSize: '0.85rem', color: createdInvite.emailSent ? '#047857' : '#b45309', marginBottom: '0.75rem' }}>
                  Email nhận: <strong>{createdInvite.email}</strong>
                  {!createdInvite.emailSent && createdInvite.emailError && (
                    <div style={{ marginTop: '0.35rem', fontSize: '0.8rem' }}>
                      Lý do: {createdInvite.emailError}. Vui lòng sao chép link bên dưới để gửi thủ công.
                    </div>
                  )}
                </div>
                <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', padding: '0.75rem', borderRadius: '6px', fontSize: '0.8rem', wordBreak: 'break-all', marginBottom: '0.75rem' }}>
                  {createdInvite.link}
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button onClick={() => copyToClipboard(createdInvite.link)} className="btn btn-primary" style={{ padding: '0.45rem 1rem', fontSize: '0.85rem' }}>
                    <Copy size={14} /> {copied ? 'Đã sao chép liên kết!' : 'Sao Chép Link Kích Hoạt'}
                  </button>
                  <button onClick={() => setShowInviteModal(false)} className="btn btn-secondary" style={{ padding: '0.45rem 1rem', fontSize: '0.85rem' }}>
                    Đóng
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleInviteSubmit}>
                <div className="grid grid-cols-2 gap-4">
                  <div className="form-group">
                    <label className="form-label">Vai trò phân quyền *</label>
                    <select
                      className="form-select"
                      value={inviteForm.role}
                      onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value as UserRole })}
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
                      value={inviteForm.employeeCode}
                      onChange={(e) => setInviteForm({ ...inviteForm, employeeCode: e.target.value })}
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
                    value={inviteForm.fullName}
                    onChange={(e) => setInviteForm({ ...inviteForm, fullName: e.target.value })}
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
                      value={inviteForm.email}
                      onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Số điện thoại</label>
                    <input
                      type="tel"
                      className="form-input"
                      placeholder="090..."
                      value={inviteForm.phone}
                      onChange={(e) => setInviteForm({ ...inviteForm, phone: e.target.value })}
                    />
                  </div>
                </div>

                {inviteForm.role === 'DENTIST' ? (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="form-group">
                      <label className="form-label">Chuyên môn sâu</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Chỉnh nha, Implant, Răng sứ..."
                        value={inviteForm.specialty}
                        onChange={(e) => setInviteForm({ ...inviteForm, specialty: e.target.value })}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Số chứng chỉ hành nghề</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="CCHN-..."
                        value={inviteForm.licenseNumber}
                        onChange={(e) => setInviteForm({ ...inviteForm, licenseNumber: e.target.value })}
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
                      value={inviteForm.department}
                      onChange={(e) => setInviteForm({ ...inviteForm, department: e.target.value })}
                    />
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
                  <button type="button" onClick={() => setShowInviteModal(false)} className="btn btn-secondary">Hủy</button>
                  <button type="submit" className="btn btn-primary" disabled={inviteLoading}>
                    {inviteLoading ? 'Đang tạo token...' : 'Tạo Tài Khoản & Lấy Mã Kích Hoạt'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ── Modal: Sửa thông tin nhân viên ───────────────────────── */}
      {editTarget && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div className="glass-panel" style={{ width: '480px', padding: '2rem', background: '#fff' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a' }}>
                Sửa Thông Tin: {editTarget.full_name}
              </h2>
              <button onClick={() => setEditTarget(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}>
                <X size={20} />
              </button>
            </div>

            {editError && (
              <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: '6px', padding: '0.75rem', marginBottom: '1rem', color: '#dc2626', fontSize: '0.875rem' }}>
                {editError}
              </div>
            )}

            <form onSubmit={handleEditSubmit}>
              <div className="form-group">
                <label className="form-label">Họ và tên *</label>
                <input
                  type="text"
                  className="form-input"
                  value={editForm.fullName}
                  onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Số điện thoại</label>
                <input
                  type="tel"
                  className="form-input"
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                />
              </div>

              {editTarget.role_code === 'DENTIST' ? (
                <div className="form-group">
                  <label className="form-label">Chuyên môn</label>
                  <input
                    type="text"
                    className="form-input"
                    value={editForm.specialty}
                    onChange={(e) => setEditForm({ ...editForm, specialty: e.target.value })}
                  />
                </div>
              ) : (
                <div className="form-group">
                  <label className="form-label">Bộ phận</label>
                  <input
                    type="text"
                    className="form-input"
                    value={editForm.department}
                    onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
                  />
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
                <button type="button" onClick={() => setEditTarget(null)} className="btn btn-secondary">Hủy</button>
                <button type="submit" className="btn btn-primary" disabled={editLoading}>
                  <Save size={15} /> {editLoading ? 'Đang lưu...' : 'Lưu Thay Đổi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal: Xác nhận xóa ───────────────────────────────────── */}
      {deleteTarget && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div className="glass-panel" style={{ width: '400px', padding: '2rem', background: '#fff' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
              <AlertTriangle size={24} color="#ef4444" />
              <h2 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>Xác Nhận Xóa Tài Khoản</h2>
            </div>
            <p style={{ color: '#475569', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
              Bạn có chắc muốn xóa tài khoản của <strong>{deleteTarget.full_name}</strong> ({deleteTarget.employee_code})?
              Thao tác này <strong>không thể hoàn tác</strong>.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button onClick={() => setDeleteTarget(null)} className="btn btn-secondary">Hủy</button>
              <button
                onClick={handleDelete}
                disabled={deleteLoading}
                style={{ background: '#ef4444', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.5rem 1.25rem', fontWeight: 700, cursor: 'pointer' }}
              >
                <Trash2 size={15} /> {deleteLoading ? 'Đang xóa...' : 'Xóa Tài Khoản'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
