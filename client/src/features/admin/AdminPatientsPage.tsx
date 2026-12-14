import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { apiRequest } from '../../services/api';
import { UserAvatar } from '../../components/UserAvatar';
import {
  UserPlus,
  Search,
  Pencil,
  Trash2,
  Lock,
  Unlock,
  KeyRound,
  CheckCircle2,
  X,
  Save,
  AlertTriangle,
  Users,
} from 'lucide-react';

interface PatientAccountItem {
  id: number;
  email: string | null;
  phone: string | null;
  full_name: string;
  avatar_url?: string | null;
  status: 'ACTIVE' | 'PENDING_ACTIVATION' | 'SUSPENDED';
  email_verified_at: string | null;
  last_login_at: string | null;
  created_at: string;
  patient_id: number | null;
  patient_code: string | null;
  gender: 'MALE' | 'FEMALE' | 'OTHER' | null;
  dob: string | null;
  address: string | null;
  appointment_count: number;
}

const GENDER_LABEL: Record<string, string> = {
  MALE: 'Nam',
  FEMALE: 'Nữ',
  OTHER: 'Khác',
};

const formatDateTime = (value: string | null) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 10);
  return date.toLocaleDateString('vi-VN');
};

export const AdminPatientsPage: React.FC = () => {
  const [patients, setPatients] = useState<PatientAccountItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'PENDING_ACTIVATION' | 'SUSPENDED'>('ALL');

  // Modal: Tạo tài khoản mới
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({
    fullName: '',
    phone: '',
    email: '',
    password: '',
    gender: 'OTHER' as 'MALE' | 'FEMALE' | 'OTHER',
    dob: '',
    address: '',
  });
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Modal: Sửa thông tin
  const [editTarget, setEditTarget] = useState<PatientAccountItem | null>(null);
  const [editForm, setEditForm] = useState({
    fullName: '',
    phone: '',
    email: '',
    gender: 'OTHER' as 'MALE' | 'FEMALE' | 'OTHER',
    dob: '',
    address: '',
  });
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Modal: Đặt lại mật khẩu
  const [resetTarget, setResetTarget] = useState<PatientAccountItem | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [resetConfirm, setResetConfirm] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  // Modal: Xác nhận xóa
  const [deleteTarget, setDeleteTarget] = useState<PatientAccountItem | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchPatients = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<PatientAccountItem[]>('/auth/patients');
      setPatients(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err.message || 'Không thể tải danh sách tài khoản bệnh nhân');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPatients();
  }, [fetchPatients]);

  const showSuccess = (msg: string) => {
    setBannerMessage(msg);
    setTimeout(() => setBannerMessage(null), 4000);
  };

  const stats = useMemo(() => {
    return {
      total: patients.length,
      active: patients.filter((p) => p.status === 'ACTIVE').length,
      pending: patients.filter((p) => p.status === 'PENDING_ACTIVATION').length,
      suspended: patients.filter((p) => p.status === 'SUSPENDED').length,
    };
  }, [patients]);

  const filteredPatients = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return patients.filter((p) => {
      const matchStatus = statusFilter === 'ALL' || p.status === statusFilter;
      if (!matchStatus) return false;
      if (!q) return true;
      return (
        p.full_name.toLowerCase().includes(q) ||
        (p.email && p.email.toLowerCase().includes(q)) ||
        (p.phone && p.phone.toLowerCase().includes(q)) ||
        (p.patient_code && p.patient_code.toLowerCase().includes(q))
      );
    });
  }, [patients, searchTerm, statusFilter]);

  const openCreateModal = () => {
    setCreateForm({
      fullName: '',
      phone: '',
      email: '',
      password: '',
      gender: 'OTHER',
      dob: '',
      address: '',
    });
    setCreateError(null);
    setShowCreateModal(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateLoading(true);
    setCreateError(null);
    try {
      await apiRequest('/auth/patients', {
        method: 'POST',
        body: JSON.stringify(createForm),
      });
      setShowCreateModal(false);
      showSuccess(`Đã tạo tài khoản bệnh nhân cho ${createForm.fullName} thành công!`);
      await fetchPatients();
    } catch (err: any) {
      setCreateError(err.message || 'Không thể tạo tài khoản bệnh nhân');
    } finally {
      setCreateLoading(false);
    }
  };

  const openEditModal = (item: PatientAccountItem) => {
    setEditTarget(item);
    setEditForm({
      fullName: item.full_name,
      phone: item.phone || '',
      email: item.email || '',
      gender: item.gender || 'OTHER',
      dob: item.dob ? item.dob.slice(0, 10) : '',
      address: item.address || '',
    });
    setEditError(null);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setEditLoading(true);
    setEditError(null);
    try {
      await apiRequest(`/auth/patients/${editTarget.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          fullName: editForm.fullName,
          phone: editForm.phone,
          email: editForm.email,
          gender: editForm.gender,
          dob: editForm.dob || null,
          address: editForm.address || null,
        }),
      });
      setEditTarget(null);
      showSuccess(`Đã cập nhật thông tin tài khoản ${editForm.fullName}.`);
      await fetchPatients();
    } catch (err: any) {
      setEditError(err.message || 'Không thể cập nhật thông tin bệnh nhân');
    } finally {
      setEditLoading(false);
    }
  };

  const handleStatusChange = async (item: PatientAccountItem, newStatus: 'ACTIVE' | 'SUSPENDED') => {
    const actionLabel =
      item.status === 'PENDING_ACTIVATION'
        ? 'kích hoạt'
        : newStatus === 'SUSPENDED'
        ? 'khóa'
        : 'mở khóa';
    if (!window.confirm(`Bạn có chắc muốn ${actionLabel} tài khoản bệnh nhân ${item.full_name}?`)) return;

    try {
      await apiRequest(`/auth/patients/${item.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus }),
      });
      showSuccess(`Đã ${actionLabel} tài khoản của ${item.full_name}.`);
      await fetchPatients();
    } catch (err: any) {
      alert('Lỗi: ' + (err.message || 'Không thể cập nhật trạng thái'));
    }
  };

  const openResetModal = (item: PatientAccountItem) => {
    setResetTarget(item);
    setResetPassword('');
    setResetConfirm('');
    setResetError(null);
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    if (resetPassword.length < 6) {
      setResetError('Mật khẩu mới phải có ít nhất 6 ký tự');
      return;
    }
    if (resetPassword !== resetConfirm) {
      setResetError('Xác nhận mật khẩu không khớp');
      return;
    }

    setResetLoading(true);
    setResetError(null);
    try {
      await apiRequest(`/auth/patients/${resetTarget.id}/reset-password`, {
        method: 'PATCH',
        body: JSON.stringify({ password: resetPassword }),
      });
      const name = resetTarget.full_name;
      setResetTarget(null);
      showSuccess(`Đã đặt lại mật khẩu cho tài khoản ${name}.`);
    } catch (err: any) {
      setResetError(err.message || 'Không thể đặt lại mật khẩu');
    } finally {
      setResetLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      const res = await apiRequest<{ preservedClinicalRecord?: boolean }>(`/auth/patients/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      const name = deleteTarget.full_name;
      setDeleteTarget(null);
      showSuccess(
        res?.preservedClinicalRecord
          ? `Đã xóa tài khoản đăng nhập của ${name} (hồ sơ khám bệnh vẫn được giữ lại).`
          : `Đã xóa tài khoản bệnh nhân ${name}.`
      );
      await fetchPatients();
    } catch (err: any) {
      alert('Lỗi: ' + (err.message || 'Không thể xóa tài khoản'));
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>
            Quản Lý Tài Khoản Bệnh Nhân
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
            Quản lý tài khoản đăng nhập của bệnh nhân: tạo mới, chỉnh sửa, kích hoạt, khóa/mở khóa và đặt lại mật khẩu
          </p>
        </div>
        <button onClick={openCreateModal} className="btn btn-primary">
          <UserPlus size={16} /> Tạo Tài Khoản Bệnh Nhân
        </button>
      </div>

      {/* Banner Success */}
      {bannerMessage && (
        <div
          style={{
            background: '#ecfdf5',
            border: '1px solid #a7f3d0',
            color: '#065f46',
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
          <CheckCircle2 size={18} /> {bannerMessage}
        </div>
      )}

      {/* Summary Stats */}
      <div className="grid grid-cols-4 gap-4" style={{ marginBottom: '1.5rem' }}>
        <div className="glass-panel" style={{ padding: '1.15rem 1.35rem' }}>
          <div style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>Tổng tài khoản</div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#0f172a', marginTop: '0.2rem' }}>{stats.total}</div>
        </div>
        <div className="glass-panel" style={{ padding: '1.15rem 1.35rem' }}>
          <div style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>Đang hoạt động</div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#10b981', marginTop: '0.2rem' }}>{stats.active}</div>
        </div>
        <div className="glass-panel" style={{ padding: '1.15rem 1.35rem' }}>
          <div style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>Chờ xác thực OTP</div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#f59e0b', marginTop: '0.2rem' }}>{stats.pending}</div>
        </div>
        <div className="glass-panel" style={{ padding: '1.15rem 1.35rem' }}>
          <div style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>Đã khóa</div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#ef4444', marginTop: '0.2rem' }}>{stats.suspended}</div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="glass-panel" style={{ padding: '1rem 1.25rem', marginBottom: '1.25rem', display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ position: 'relative', flex: '1 1 280px', maxWidth: '420px' }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
          <input
            type="text"
            className="form-input"
            style={{ paddingLeft: '2.35rem' }}
            placeholder="Tìm theo tên, mã BN, email hoặc SĐT..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>Trạng thái:</span>
          <select
            className="form-select"
            style={{ width: 'auto', minWidth: '185px' }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang hoạt động</option>
            <option value="PENDING_ACTIVATION">Chờ xác thực OTP</option>
            <option value="SUSPENDED">Đã khóa</option>
          </select>
        </div>
      </div>

      {/* Patients Table */}
      <div className="glass-panel" style={{ padding: '1.5rem', overflowX: 'auto' }}>
        {loading ? (
          <p style={{ textAlign: 'center', color: '#64748b', padding: '2rem' }}>Đang tải danh sách tài khoản bệnh nhân...</p>
        ) : error ? (
          <p style={{ textAlign: 'center', color: '#ef4444', padding: '2rem' }}>{error}</p>
        ) : filteredPatients.length === 0 ? (
          <div style={{ textAlign: 'center', color: '#64748b', padding: '2.5rem' }}>
            <Users size={32} style={{ margin: '0 auto 0.5rem auto', color: '#94a3b8' }} />
            <p style={{ fontWeight: 600, color: '#0f172a' }}>Không có tài khoản bệnh nhân phù hợp</p>
            <p style={{ fontSize: '0.85rem', marginTop: '0.25rem' }}>
              Thử thay đổi từ khóa tìm kiếm hoặc tạo tài khoản bệnh nhân mới.
            </p>
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #cbd5e1', color: '#475569' }}>
                <th style={{ padding: '0.75rem 0.9rem' }}>Mã BN</th>
                <th style={{ padding: '0.75rem 0.9rem' }}>Bệnh Nhân</th>
                <th style={{ padding: '0.75rem 0.9rem' }}>Email & Điện Thoại</th>
                <th style={{ padding: '0.75rem 0.9rem' }}>Lịch Hẹn</th>
                <th style={{ padding: '0.75rem 0.9rem' }}>Trạng Thái</th>
                <th style={{ padding: '0.75rem 0.9rem' }}>Ngày Tạo / Đăng Nhập</th>
                <th style={{ padding: '0.75rem 0.9rem', textAlign: 'center' }}>Thao Tác</th>
              </tr>
            </thead>
            <tbody>
              {filteredPatients.map((item) => (
                <tr key={item.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '0.9rem', fontWeight: 800, color: '#0d9488', whiteSpace: 'nowrap' }}>
                    {item.patient_code || `USER-${item.id}`}
                  </td>
                  <td style={{ padding: '0.9rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <UserAvatar name={item.full_name} src={item.avatar_url} size={34} fontSize="0.8rem" />
                      <div>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>{item.full_name}</div>
                        <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                          {item.gender ? GENDER_LABEL[item.gender] || item.gender : '—'}
                          {item.dob ? ` • ${item.dob.slice(0, 10)}` : ''}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '0.9rem', fontSize: '0.85rem' }}>
                    <div style={{ color: '#0f172a' }}>{item.email || '—'}</div>
                    <div style={{ color: '#64748b' }}>{item.phone || '—'}</div>
                  </td>
                  <td style={{ padding: '0.9rem', fontWeight: 700, color: '#334155' }}>
                    {item.appointment_count || 0} lượt
                  </td>
                  <td style={{ padding: '0.9rem' }}>
                    {item.status === 'ACTIVE' ? (
                      <span className="badge badge-success">Đang hoạt động</span>
                    ) : item.status === 'PENDING_ACTIVATION' ? (
                      <span className="badge badge-warning">Chờ xác thực OTP</span>
                    ) : (
                      <span className="badge" style={{ background: '#fee2e2', color: '#dc2626' }}>Đã khóa</span>
                    )}
                  </td>
                  <td style={{ padding: '0.9rem', fontSize: '0.8rem', color: '#64748b' }}>
                    <div>Tạo: {formatDateTime(item.created_at)}</div>
                    <div>Login: {formatDateTime(item.last_login_at)}</div>
                  </td>
                  <td style={{ padding: '0.9rem', textAlign: 'center' }}>
                    <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'center' }}>
                      {/* Sửa thông tin */}
                      <button
                        onClick={() => openEditModal(item)}
                        title="Sửa thông tin"
                        style={{ background: '#eff6ff', border: 'none', borderRadius: '6px', padding: '6px 8px', cursor: 'pointer', color: '#3b82f6' }}
                      >
                        <Pencil size={15} />
                      </button>

                      {/* Kích hoạt trực tiếp nếu đang PENDING_ACTIVATION */}
                      {item.status === 'PENDING_ACTIVATION' && (
                        <button
                          onClick={() => handleStatusChange(item, 'ACTIVE')}
                          title="Kích hoạt tài khoản ngay"
                          style={{ background: '#ecfdf5', border: 'none', borderRadius: '6px', padding: '6px 8px', cursor: 'pointer', color: '#10b981' }}
                        >
                          <CheckCircle2 size={15} />
                        </button>
                      )}

                      {/* Khóa / Mở khóa */}
                      {item.status !== 'PENDING_ACTIVATION' && (
                        <button
                          onClick={() => handleStatusChange(item, item.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED')}
                          title={item.status === 'SUSPENDED' ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}
                          style={{
                            background: item.status === 'SUSPENDED' ? '#f0fdf4' : '#fff7ed',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '6px 8px',
                            cursor: 'pointer',
                            color: item.status === 'SUSPENDED' ? '#16a34a' : '#f97316',
                          }}
                        >
                          {item.status === 'SUSPENDED' ? <Unlock size={15} /> : <Lock size={15} />}
                        </button>
                      )}

                      {/* Đặt lại mật khẩu */}
                      <button
                        onClick={() => openResetModal(item)}
                        title="Đặt lại mật khẩu"
                        style={{ background: '#f5f3ff', border: 'none', borderRadius: '6px', padding: '6px 8px', cursor: 'pointer', color: '#6366f1' }}
                      >
                        <KeyRound size={15} />
                      </button>

                      {/* Xóa tài khoản */}
                      <button
                        onClick={() => setDeleteTarget(item)}
                        title="Xóa tài khoản"
                        style={{ background: '#fef2f2', border: 'none', borderRadius: '6px', padding: '6px 8px', cursor: 'pointer', color: '#ef4444' }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* ── Modal: Tạo tài khoản bệnh nhân mới ─────────────────── */}
      {showCreateModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div className="glass-panel" style={{ width: '540px', padding: '2rem', background: '#fff', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem' }}>
              <div>
                <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0f172a' }}>
                  Tạo Tài Khoản Bệnh Nhân Mới
                </h2>
                <p style={{ fontSize: '0.85rem', color: '#64748b', marginTop: '0.2rem' }}>
                  Tài khoản do Admin tạo sẽ được kích hoạt sẵn để bệnh nhân đăng nhập ngay.
                </p>
              </div>
              <button onClick={() => setShowCreateModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}>
                <X size={20} />
              </button>
            </div>

            {createError && (
              <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: '6px', padding: '0.75rem', marginBottom: '1rem', color: '#dc2626', fontSize: '0.875rem' }}>
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateSubmit}>
              <div className="form-group">
                <label className="form-label">Họ và tên *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="VD: Nguyễn Văn An"
                  value={createForm.fullName}
                  onChange={(e) => setCreateForm({ ...createForm, fullName: e.target.value })}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="form-group">
                  <label className="form-label">Số điện thoại *</label>
                  <input
                    type="tel"
                    className="form-input"
                    placeholder="0901234567"
                    value={createForm.phone}
                    onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Email *</label>
                  <input
                    type="email"
                    className="form-input"
                    placeholder="benhnhan@gmail.com"
                    value={createForm.email}
                    onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="form-group">
                  <label className="form-label">Mật khẩu khởi tạo *</label>
                  <input
                    type="password"
                    className="form-input"
                    placeholder="Tối thiểu 6 ký tự"
                    minLength={6}
                    value={createForm.password}
                    onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Giới tính</label>
                  <select
                    className="form-select"
                    value={createForm.gender}
                    onChange={(e) => setCreateForm({ ...createForm, gender: e.target.value as any })}
                  >
                    <option value="MALE">Nam</option>
                    <option value="FEMALE">Nữ</option>
                    <option value="OTHER">Khác</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="form-group">
                  <label className="form-label">Ngày sinh</label>
                  <input
                    type="date"
                    className="form-input"
                    value={createForm.dob}
                    onChange={(e) => setCreateForm({ ...createForm, dob: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Địa chỉ</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="TP. Hồ Chí Minh"
                    value={createForm.address}
                    onChange={(e) => setCreateForm({ ...createForm, address: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
                <button type="button" onClick={() => setShowCreateModal(false)} className="btn btn-secondary">Hủy</button>
                <button type="submit" className="btn btn-primary" disabled={createLoading}>
                  {createLoading ? 'Đang tạo...' : 'Tạo Tài Khoản'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal: Sửa thông tin tài khoản bệnh nhân ──────────── */}
      {editTarget && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div className="glass-panel" style={{ width: '520px', padding: '2rem', background: '#fff', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a' }}>
                Sửa Tài Khoản: {editTarget.full_name}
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

              <div className="grid grid-cols-2 gap-4">
                <div className="form-group">
                  <label className="form-label">Số điện thoại *</label>
                  <input
                    type="tel"
                    className="form-input"
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Email *</label>
                  <input
                    type="email"
                    className="form-input"
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="form-group">
                  <label className="form-label">Giới tính</label>
                  <select
                    className="form-select"
                    value={editForm.gender}
                    onChange={(e) => setEditForm({ ...editForm, gender: e.target.value as any })}
                  >
                    <option value="MALE">Nam</option>
                    <option value="FEMALE">Nữ</option>
                    <option value="OTHER">Khác</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Ngày sinh</label>
                  <input
                    type="date"
                    className="form-input"
                    value={editForm.dob}
                    onChange={(e) => setEditForm({ ...editForm, dob: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Địa chỉ</label>
                <input
                  type="text"
                  className="form-input"
                  value={editForm.address}
                  onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                />
              </div>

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

      {/* ── Modal: Đặt lại mật khẩu ─────────────────────────────── */}
      {resetTarget && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div className="glass-panel" style={{ width: '440px', padding: '2rem', background: '#fff' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a' }}>
                Đặt Lại Mật Khẩu
              </h2>
              <button onClick={() => setResetTarget(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}>
                <X size={20} />
              </button>
            </div>
            <p style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '1rem' }}>
              Bệnh nhân: <strong>{resetTarget.full_name}</strong> ({resetTarget.email || resetTarget.phone})
            </p>

            {resetError && (
              <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: '6px', padding: '0.75rem', marginBottom: '1rem', color: '#dc2626', fontSize: '0.875rem' }}>
                {resetError}
              </div>
            )}

            <form onSubmit={handleResetPasswordSubmit}>
              <div className="form-group">
                <label className="form-label">Mật khẩu mới *</label>
                <input
                  type="password"
                  className="form-input"
                  placeholder="Tối thiểu 6 ký tự"
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Xác nhận mật khẩu mới *</label>
                <input
                  type="password"
                  className="form-input"
                  placeholder="Nhập lại mật khẩu mới"
                  value={resetConfirm}
                  onChange={(e) => setResetConfirm(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.25rem' }}>
                <button type="button" onClick={() => setResetTarget(null)} className="btn btn-secondary">Hủy</button>
                <button type="submit" className="btn btn-primary" disabled={resetLoading}>
                  <KeyRound size={15} /> {resetLoading ? 'Đang cập nhật...' : 'Xác Nhận Đổi Mật Khẩu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal: Xác nhận xóa tài khoản ───────────────────────── */}
      {deleteTarget && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div className="glass-panel" style={{ width: '430px', padding: '2rem', background: '#fff' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
              <AlertTriangle size={24} color="#ef4444" />
              <h2 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>Xác Nhận Xóa Tài Khoản</h2>
            </div>
            <p style={{ color: '#475569', fontSize: '0.9rem', marginBottom: '0.75rem' }}>
              Bạn có chắc muốn xóa tài khoản bệnh nhân <strong>{deleteTarget.full_name}</strong> ({deleteTarget.patient_code || deleteTarget.email})?
            </p>
            <p style={{ color: '#64748b', fontSize: '0.82rem', marginBottom: '1.5rem' }}>
              Nếu bệnh nhân đã có lịch hẹn hoặc hồ sơ khám bệnh, hệ thống sẽ tự động giữ lại hồ sơ y tế và chỉ gỡ tài khoản đăng nhập.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button onClick={() => setDeleteTarget(null)} className="btn btn-secondary">Hủy</button>
              <button
                onClick={handleDelete}
                disabled={deleteLoading}
                style={{ background: '#ef4444', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.5rem 1.25rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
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
