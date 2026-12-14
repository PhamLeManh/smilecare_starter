import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { apiRequest } from '../../services/api';
import { AuthUser, UserRole } from '../../types/auth';
import {
  User,
  Mail,
  Phone,
  Calendar,
  MapPin,
  Camera,
  Save,
  Lock,
  CheckCircle2,
  ShieldAlert,
  Trash2,
  Eye,
  EyeOff,
  Stethoscope,
  Building2,
} from 'lucide-react';

interface AccountProfileViewProps {
  wrapperClassName?: string;
  wrapperStyle?: React.CSSProperties;
}

const ROLE_META: Record<UserRole, { title: string; subtitle: string; badgeFallback: string }> = {
  PATIENT: {
    title: 'Trang Cá Nhân Bệnh Nhân',
    subtitle: 'Cập nhật ảnh đại diện, họ tên, Gmail, số điện thoại, ngày sinh và bảo mật tài khoản của bạn',
    badgeFallback: 'Tài khoản bệnh nhân',
  },
  RECEPTIONIST: {
    title: 'Trang Cá Nhân Lễ Tân',
    subtitle: 'Cập nhật ảnh đại diện, họ tên, email, số điện thoại, bộ phận công tác và đổi mật khẩu',
    badgeFallback: 'Lễ tân phòng khám',
  },
  DENTIST: {
    title: 'Trang Cá Nhân Bác Sĩ Nha Khoa',
    subtitle: 'Cập nhật ảnh đại diện, thông tin liên hệ, hồ sơ chuyên môn và đổi mật khẩu tài khoản',
    badgeFallback: 'Bác sĩ nha khoa',
  },
  ADMIN: {
    title: 'Trang Cá Nhân Quản Trị Viên',
    subtitle: 'Cập nhật ảnh đại diện, thông tin cá nhân, bộ phận và bảo mật tài khoản quản trị',
    badgeFallback: 'Quản trị viên',
  },
};

export const AccountProfileView: React.FC<AccountProfileViewProps> = ({
  wrapperClassName,
  wrapperStyle,
}) => {
  const { user, updateUserProfile, refreshProfile } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const role: UserRole = user?.role || 'PATIENT';
  const meta = ROLE_META[role];

  const [profileForm, setProfileForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    avatarUrl: '',
    // Patient fields
    dob: '',
    gender: 'OTHER' as 'MALE' | 'FEMALE' | 'OTHER',
    address: '',
    // Staff / Receptionist / Admin fields
    department: '',
    // Dentist fields
    specialty: '',
    licenseNumber: '',
    experienceYears: '',
    roomNumber: '',
    bio: '',
  });

  const [avatarBroken, setAvatarBroken] = useState(false);
  const [avatarLoading, setAvatarLoading] = useState(false);

  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  useEffect(() => {
    refreshProfile().catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    setProfileForm({
      fullName: user.fullName || user.patient?.full_name || '',
      email: user.email || user.patient?.email || '',
      phone: user.phone || user.patient?.phone || '',
      avatarUrl: user.avatarUrl || '',
      dob: user.patient?.dob ? String(user.patient.dob).slice(0, 10) : '',
      gender: (user.patient?.gender as 'MALE' | 'FEMALE' | 'OTHER') || 'OTHER',
      address: user.patient?.address || '',
      department: user.staff?.department || '',
      specialty: user.dentist?.specialty || '',
      licenseNumber: user.dentist?.license_number || '',
      experienceYears:
        user.dentist?.experience_years !== undefined && user.dentist?.experience_years !== null
          ? String(user.dentist.experience_years)
          : '',
      roomNumber: user.dentist?.room_number || '',
      bio: user.dentist?.bio || '',
    });
    setAvatarBroken(false);
  }, [user]);

  const buildUpdatePayload = (overrideAvatarUrl?: string | null) => {
    const base: Record<string, any> = {
      fullName: profileForm.fullName.trim() || user?.fullName || '',
      email: profileForm.email.trim() || user?.email || '',
      phone: profileForm.phone.trim() || null,
      avatarUrl: overrideAvatarUrl !== undefined ? overrideAvatarUrl : profileForm.avatarUrl.trim() || null,
    };

    if (role === 'PATIENT') {
      base.dob = profileForm.dob || null;
      base.gender = profileForm.gender;
      base.address = profileForm.address.trim() || null;
    } else if (role === 'DENTIST') {
      base.specialty = profileForm.specialty.trim() || null;
      base.licenseNumber = profileForm.licenseNumber.trim() || null;
      base.experienceYears = profileForm.experienceYears !== '' ? Number(profileForm.experienceYears) : 0;
      base.roomNumber = profileForm.roomNumber.trim() || null;
      base.bio = profileForm.bio.trim() || null;
    } else {
      base.department = profileForm.department.trim() || null;
    }

    return base;
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileLoading(true);
    setProfileError(null);
    setProfileSuccess(null);

    try {
      const updated = await apiRequest<AuthUser>('/auth/me', {
        method: 'PUT',
        body: JSON.stringify(buildUpdatePayload()),
      });
      updateUserProfile(updated);
      setProfileSuccess('Đã cập nhật thông tin cá nhân thành công!');
    } catch (err: any) {
      setProfileError(err.message || 'Không thể cập nhật thông tin cá nhân');
    } finally {
      setProfileLoading(false);
    }
  };

  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setProfileError('Vui lòng chọn tệp hình ảnh (PNG, JPG, WEBP hoặc GIF)');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setProfileError('Kích thước ảnh đại diện tối đa 2MB');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = typeof reader.result === 'string' ? reader.result : '';
      if (!base64) return;
      setAvatarLoading(true);
      setProfileError(null);
      setProfileSuccess(null);
      try {
        const updated = await apiRequest<AuthUser>('/auth/me/avatar', {
          method: 'POST',
          body: JSON.stringify({ imageBase64: base64 }),
        });
        updateUserProfile(updated);
        setAvatarBroken(false);
        setProfileSuccess('Đã tải lên ảnh đại diện mới!');
      } catch (err: any) {
        setProfileError(err.message || 'Không thể tải lên ảnh đại diện');
      } finally {
        setAvatarLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveAvatar = async () => {
    setAvatarLoading(true);
    setProfileError(null);
    setProfileSuccess(null);
    try {
      const updated = await apiRequest<AuthUser>('/auth/me', {
        method: 'PUT',
        body: JSON.stringify(buildUpdatePayload(null)),
      });
      updateUserProfile(updated);
      setProfileSuccess('Đã gỡ ảnh đại diện.');
    } catch (err: any) {
      setProfileError(err.message || 'Không thể gỡ ảnh đại diện');
    } finally {
      setAvatarLoading(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (passwordForm.newPassword.length < 6) {
      setPasswordError('Mật khẩu mới phải từ 6 ký tự trở lên');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('Xác nhận mật khẩu mới không khớp');
      return;
    }

    setPasswordLoading(true);
    try {
      await apiRequest('/auth/change-password', {
        method: 'PATCH',
        body: JSON.stringify({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        }),
      });
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPasswordSuccess('Đổi mật khẩu thành công!');
    } catch (err: any) {
      setPasswordError(err.message || 'Không thể đổi mật khẩu');
    } finally {
      setPasswordLoading(false);
    }
  };

  const previewAvatarUrl = profileForm.avatarUrl.trim() || user?.avatarUrl || '';
  const codeBadge =
    user?.patient?.patient_code ||
    user?.dentist?.employee_code ||
    user?.staff?.employee_code ||
    meta.badgeFallback;

  const initials = (user?.fullName || 'SC')
    .split(' ')
    .filter(Boolean)
    .slice(-2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('');

  return (
    <div className={wrapperClassName} style={wrapperStyle}>
      {/* Header */}
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.85rem', fontWeight: 800, color: '#0f172a' }}>{meta.title}</h1>
        <p style={{ color: '#64748b', fontSize: '0.92rem' }}>{meta.subtitle}</p>
      </div>

      {/* Top Profile Banner + Avatar */}
      <div
        className="glass-panel"
        style={{
          padding: '1.75rem',
          marginBottom: '1.75rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1.5rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' }}>
          <div
            style={{
              width: '88px',
              height: '88px',
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #0d9488 0%, #0284c7 100%)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.6rem',
              fontWeight: 800,
              overflow: 'hidden',
              border: '3px solid #ccfbf1',
              flexShrink: 0,
            }}
          >
            {previewAvatarUrl && !avatarBroken ? (
              <img
                src={previewAvatarUrl}
                alt={user?.fullName || 'Avatar'}
                onError={() => setAvatarBroken(true)}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              <span>{initials || 'SC'}</span>
            )}
          </div>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
              <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0f172a' }}>
                {user?.fullName || 'Người dùng'}
              </h2>
              <span className="badge badge-info">{codeBadge}</span>
              {user?.roleName && <span className="badge badge-success">{user.roleName}</span>}
            </div>
            <div style={{ fontSize: '0.88rem', color: '#64748b', marginTop: '0.35rem' }}>
              {user?.email || 'Chưa cập nhật email'} • {user?.phone || 'Chưa có SĐT'}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: '0.25rem' }}>
              Hỗ trợ ảnh PNG, JPG, WEBP, GIF tối đa 2MB hoặc dán link ảnh bên dưới
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={handleAvatarFileChange}
            style={{ display: 'none' }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={avatarLoading}
            className="btn btn-primary"
            style={{ padding: '0.55rem 1rem', fontSize: '0.875rem' }}
          >
            <Camera size={16} /> {avatarLoading ? 'Đang tải...' : 'Đổi Ảnh Đại Diện'}
          </button>
          {(user?.avatarUrl || profileForm.avatarUrl) && (
            <button
              type="button"
              onClick={handleRemoveAvatar}
              disabled={avatarLoading}
              className="btn btn-secondary"
              style={{ padding: '0.55rem 0.9rem', fontSize: '0.875rem', color: '#dc2626' }}
            >
              <Trash2 size={15} /> Gỡ ảnh
            </button>
          )}
        </div>
      </div>

      {/* Main 2-column Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.75rem', alignItems: 'start' }}>
        {/* Form 1: Thông tin cá nhân */}
        <div className="glass-panel" style={{ padding: '1.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginBottom: '1.25rem' }}>
            {role === 'DENTIST' ? (
              <Stethoscope size={20} color="#0d9488" />
            ) : role === 'RECEPTIONIST' || role === 'ADMIN' ? (
              <Building2 size={20} color="#0d9488" />
            ) : (
              <User size={20} color="#0d9488" />
            )}
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a' }}>
              {role === 'DENTIST' ? 'Thông Tin Cá Nhân & Chuyên Môn' : 'Thông Tin Cá Nhân'}
            </h3>
          </div>

          {profileError && (
            <div style={{ padding: '0.75rem 1rem', borderRadius: '8px', background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
              <ShieldAlert size={17} /> <span>{profileError}</span>
            </div>
          )}

          {profileSuccess && (
            <div style={{ padding: '0.75rem 1rem', borderRadius: '8px', background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
              <CheckCircle2 size={17} /> <span>{profileSuccess}</span>
            </div>
          )}

          <form onSubmit={handleProfileSubmit}>
            <div className="form-group">
              <label className="form-label">Họ và tên *</label>
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  className="form-input"
                  style={{ paddingLeft: '2.4rem' }}
                  placeholder="Nhập họ và tên"
                  value={profileForm.fullName}
                  onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
                  required
                />
                <User size={16} color="#94a3b8" style={{ position: 'absolute', left: '0.8rem', top: '50%', transform: 'translateY(-50%)' }} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="form-group">
                <label className="form-label">Gmail / Email *</label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="email"
                    className="form-input"
                    style={{ paddingLeft: '2.4rem' }}
                    placeholder="ten@gmail.com"
                    value={profileForm.email}
                    onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                    required
                  />
                  <Mail size={16} color="#94a3b8" style={{ position: 'absolute', left: '0.8rem', top: '50%', transform: 'translateY(-50%)' }} />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">
                  Số điện thoại {role === 'PATIENT' ? '*' : ''}
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="tel"
                    className="form-input"
                    style={{ paddingLeft: '2.4rem' }}
                    placeholder="0901234567"
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                    required={role === 'PATIENT'}
                  />
                  <Phone size={16} color="#94a3b8" style={{ position: 'absolute', left: '0.8rem', top: '50%', transform: 'translateY(-50%)' }} />
                </div>
              </div>
            </div>

            {role === 'PATIENT' && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div className="form-group">
                    <label className="form-label">Ngày sinh</label>
                    <div style={{ position: 'relative' }}>
                      <input
                        type="date"
                        className="form-input"
                        style={{ paddingLeft: '2.4rem' }}
                        value={profileForm.dob}
                        onChange={(e) => setProfileForm({ ...profileForm, dob: e.target.value })}
                      />
                      <Calendar size={16} color="#94a3b8" style={{ position: 'absolute', left: '0.8rem', top: '50%', transform: 'translateY(-50%)' }} />
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Giới tính</label>
                    <select
                      className="form-select"
                      value={profileForm.gender}
                      onChange={(e) => setProfileForm({ ...profileForm, gender: e.target.value as 'MALE' | 'FEMALE' | 'OTHER' })}
                    >
                      <option value="MALE">Nam</option>
                      <option value="FEMALE">Nữ</option>
                      <option value="OTHER">Khác</option>
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Địa chỉ</label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type="text"
                      className="form-input"
                      style={{ paddingLeft: '2.4rem' }}
                      placeholder="Quận 1, TP.HCM"
                      value={profileForm.address}
                      onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                    />
                    <MapPin size={16} color="#94a3b8" style={{ position: 'absolute', left: '0.8rem', top: '50%', transform: 'translateY(-50%)' }} />
                  </div>
                </div>
              </>
            )}

            {role === 'DENTIST' && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div className="form-group">
                    <label className="form-label">Chuyên khoa</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Chỉnh nha, Implant, Răng sứ..."
                      value={profileForm.specialty}
                      onChange={(e) => setProfileForm({ ...profileForm, specialty: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Số chứng chỉ hành nghề</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="CCHN-..."
                      value={profileForm.licenseNumber}
                      onChange={(e) => setProfileForm({ ...profileForm, licenseNumber: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="form-group">
                    <label className="form-label">Số năm kinh nghiệm</label>
                    <input
                      type="number"
                      min={0}
                      max={80}
                      className="form-input"
                      placeholder="VD: 8"
                      value={profileForm.experienceYears}
                      onChange={(e) => setProfileForm({ ...profileForm, experienceYears: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Phòng khám</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="VD: Phòng 201"
                      value={profileForm.roomNumber}
                      onChange={(e) => setProfileForm({ ...profileForm, roomNumber: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Giới thiệu / Tiểu sử chuyên môn</label>
                  <textarea
                    className="form-input"
                    rows={3}
                    placeholder="Kinh nghiệm điều trị, bằng cấp, thế mạnh chuyên môn..."
                    value={profileForm.bio}
                    onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                  />
                </div>
              </>
            )}

            {(role === 'RECEPTIONIST' || role === 'ADMIN') && (
              <div className="form-group">
                <label className="form-label">Bộ phận công tác</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder={role === 'RECEPTIONIST' ? 'RECEPTION / Quầy lễ tân' : 'ADMINISTRATION'}
                  value={profileForm.department}
                  onChange={(e) => setProfileForm({ ...profileForm, department: e.target.value })}
                />
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Đường dẫn Avatar (URL tùy chọn)</label>
              <input
                type="text"
                className="form-input"
                placeholder="https://... hoặc dùng nút Đổi Ảnh Đại Diện ở trên"
                value={profileForm.avatarUrl}
                onChange={(e) => {
                  setAvatarBroken(false);
                  setProfileForm({ ...profileForm, avatarUrl: e.target.value });
                }}
              />
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '0.5rem' }} disabled={profileLoading}>
              <Save size={16} /> {profileLoading ? 'Đang lưu thay đổi...' : 'Lưu Thông Tin Cá Nhân'}
            </button>
          </form>
        </div>

        {/* Form 2: Đổi mật khẩu */}
        <div className="glass-panel" style={{ padding: '1.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
              <Lock size={20} color="#0284c7" />
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a' }}>Đổi Mật Khẩu</h3>
            </div>
            <button
              type="button"
              onClick={() => setShowPasswords((v) => !v)}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#64748b',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                fontSize: '0.8rem',
                fontWeight: 600,
              }}
            >
              {showPasswords ? <EyeOff size={15} /> : <Eye size={15} />}
              {showPasswords ? 'Ẩn' : 'Hiện'}
            </button>
          </div>

          {passwordError && (
            <div style={{ padding: '0.75rem 1rem', borderRadius: '8px', background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
              <ShieldAlert size={17} /> <span>{passwordError}</span>
            </div>
          )}

          {passwordSuccess && (
            <div style={{ padding: '0.75rem 1rem', borderRadius: '8px', background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
              <CheckCircle2 size={17} /> <span>{passwordSuccess}</span>
            </div>
          )}

          <form onSubmit={handlePasswordSubmit}>
            <div className="form-group">
              <label className="form-label">Mật khẩu hiện tại *</label>
              <input
                type={showPasswords ? 'text' : 'password'}
                className="form-input"
                placeholder="Nhập mật khẩu đang sử dụng"
                value={passwordForm.currentPassword}
                onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Mật khẩu mới *</label>
              <input
                type={showPasswords ? 'text' : 'password'}
                className="form-input"
                placeholder="Tối thiểu 6 ký tự"
                minLength={6}
                value={passwordForm.newPassword}
                onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Xác nhận mật khẩu mới *</label>
              <input
                type={showPasswords ? 'text' : 'password'}
                className="form-input"
                placeholder="Nhập lại mật khẩu mới"
                minLength={6}
                value={passwordForm.confirmPassword}
                onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                required
              />
            </div>

            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '0.85rem 1rem', fontSize: '0.8rem', color: '#64748b', marginBottom: '1.25rem' }}>
              💡 Nên dùng mật khẩu từ 6 ký tự trở lên kết hợp chữ hoa, chữ thường và số để bảo vệ tài khoản nội bộ.
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={passwordLoading}>
              <Lock size={16} /> {passwordLoading ? 'Đang cập nhật...' : 'Cập Nhật Mật Khẩu'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
