import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import {
  Sparkles,
  User,
  Phone,
  Mail,
  Lock,
  Calendar,
  MapPin,
  ArrowRight,
  ShieldAlert,
  ShieldCheck,
  RefreshCw,
  CheckCircle2,
  ArrowLeft,
} from 'lucide-react';

export const RegisterPage: React.FC = () => {
  const { register, verifyOtp, resendOtp } = useAuth();
  const navigate = useNavigate();

  // Step 1: Điền thông tin | Step 2: Xác thực mã OTP
  const [step, setStep] = useState<1 | 2>(1);

  const [formData, setFormData] = useState({
    fullName: '',
    phone: '',
    email: '',
    password: '',
    gender: 'FEMALE',
    dob: '',
    address: '',
  });

  const [otpCode, setOtpCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Đếm ngược gửi lại mã OTP (60s)
  const [countdown, setCountdown] = useState(60);
  const [canResend, setCanResend] = useState(false);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (step === 2 && countdown > 0) {
      timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    } else if (step === 2 && countdown === 0) {
      setCanResend(true);
    }
    return () => clearTimeout(timer);
  }, [step, countdown]);

  // Xử lý gửi form đăng ký (Step 1)
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await register({
        ...formData,
        fullName: formData.fullName.trim(),
        phone: formData.phone.trim(),
        email: formData.email.trim(),
        address: formData.address.trim() || undefined,
      });
      setSuccessMsg(res.message || 'Mã OTP đã được gửi về Gmail của bạn');
      setStep(2);
      setCountdown(60);
      setCanResend(false);
      setOtpCode('');
    } catch (err: any) {
      setError(err.message || 'Đăng ký tài khoản không thành công');
    } finally {
      setLoading(false);
    }
  };

  // Xử lý xác nhận mã OTP (Step 2)
  const handleVerifyOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!otpCode || otpCode.length !== 6) {
      setError('Vui lòng nhập đúng 6 chữ số mã OTP');
      return;
    }

    setLoading(true);
    try {
      await verifyOtp(formData.email.trim(), otpCode.trim());
      navigate('/booking');
    } catch (err: any) {
      setError(err.message || 'Mã OTP không hợp lệ hoặc đã hết hạn');
    } finally {
      setLoading(false);
    }
  };

  // Xử lý gửi lại mã OTP
  const handleResendOtp = async () => {
    if (!canResend || loading) return;
    setError(null);
    setLoading(true);

    try {
      const msg = await resendOtp(formData.email.trim());
      setSuccessMsg(msg || 'Đã gửi lại mã OTP mới về Gmail');
      setCountdown(60);
      setCanResend(false);
      setOtpCode('');
    } catch (err: any) {
      setError(err.message || 'Không thể gửi lại mã OTP');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: 'calc(100vh - 70px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2.5rem 1rem' }}>
      <div className="glass-panel" style={{ width: '100%', maxWidth: '540px', padding: '2.5rem' }}>
        
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '12px',
              background: 'linear-gradient(135deg, #0d9488 0%, #0284c7 100%)',
              color: '#ffffff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '0.75rem',
              boxShadow: '0 4px 12px rgba(13, 148, 136, 0.3)',
            }}
          >
            {step === 1 ? <Sparkles size={24} /> : <ShieldCheck size={24} />}
          </div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a' }}>
            {step === 1 ? 'Tạo Tài Khoản Bệnh Nhân' : 'Xác Thực Mã OTP Qua Gmail'}
          </h1>
          <p style={{ fontSize: '0.875rem', color: '#64748b' }}>
            {step === 1
              ? 'Đăng ký để chủ động đặt lịch khám, xem phác đồ và đơn thuốc'
              : 'Nhập mã 6 chữ số đã được gửi tới hộp thư của bạn'}
          </p>
        </div>

        {/* Thông báo lỗi */}
        {error && (
          <div
            style={{
              padding: '0.75rem 1rem',
              borderRadius: '8px',
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#dc2626',
              fontSize: '0.85rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              marginBottom: '1.25rem',
            }}
          >
            <ShieldAlert size={18} />
            <span>{error}</span>
          </div>
        )}

        {/* Thông báo thành công */}
        {successMsg && (
          <div
            style={{
              padding: '0.75rem 1rem',
              borderRadius: '8px',
              background: '#ecfdf5',
              border: '1px solid #a7f3d0',
              color: '#065f46',
              fontSize: '0.85rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              marginBottom: '1.25rem',
            }}
          >
            <CheckCircle2 size={18} />
            <span>{successMsg}</span>
          </div>
        )}

        {/* ── BƯỚC 1: ĐIỀN THÔNG TIN ─────────────────────────────────── */}
        {step === 1 && (
          <form onSubmit={handleRegisterSubmit}>
            <div className="form-group">
              <label className="form-label">Họ và tên *</label>
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  className="form-input"
                  style={{ paddingLeft: '2.5rem' }}
                  placeholder="Nguyễn Văn A"
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  required
                />
                <User size={16} color="#94a3b8" style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)' }} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="form-group">
                <label className="form-label">Số điện thoại *</label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="tel"
                    className="form-input"
                    style={{ paddingLeft: '2.5rem' }}
                    placeholder="0901234567"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    required
                  />
                  <Phone size={16} color="#94a3b8" style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)' }} />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Địa chỉ Gmail *</label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="email"
                    className="form-input"
                    style={{ paddingLeft: '2.5rem' }}
                    placeholder="example@gmail.com"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    required
                  />
                  <Mail size={16} color="#94a3b8" style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)' }} />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="form-group">
                <label className="form-label">Ngày sinh</label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="date"
                    className="form-input"
                    style={{ paddingLeft: '2.5rem' }}
                    value={formData.dob}
                    onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
                  />
                  <Calendar size={16} color="#94a3b8" style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)' }} />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Giới tính</label>
                <select
                  className="form-select"
                  value={formData.gender}
                  onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                >
                  <option value="FEMALE">Nữ</option>
                  <option value="MALE">Nam</option>
                  <option value="OTHER">Khác</option>
                </select>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Địa chỉ nhà</label>
              <div style={{ position: 'relative' }}>
                <input
                  type="text"
                  className="form-input"
                  style={{ paddingLeft: '2.5rem' }}
                  placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/TP..."
                  maxLength={255}
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                />
                <MapPin size={16} color="#94a3b8" style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)' }} />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Mật khẩu khởi tạo *</label>
              <div style={{ position: 'relative' }}>
                <input
                  type="password"
                  className="form-input"
                  style={{ paddingLeft: '2.5rem' }}
                  placeholder="Tối thiểu 6 ký tự..."
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  required
                />
                <Lock size={16} color="#94a3b8" style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)' }} />
              </div>
            </div>

            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '0.75rem 1rem', marginBottom: '1.25rem', fontSize: '0.8rem', color: '#64748b' }}>
              ℹ️ Sau khi bấm đăng ký, hệ thống sẽ gửi <strong>mã OTP gồm 6 chữ số</strong> về địa chỉ Gmail của bạn để xác nhận kích hoạt tài khoản.
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: '0.75rem', marginTop: '0.25rem' }} disabled={loading}>
              {loading ? 'Đang gửi mã OTP...' : 'Tiếp Tục & Nhận Mã OTP'} <ArrowRight size={16} />
            </button>
          </form>
        )}

        {/* ── BƯỚC 2: NHẬP MÃ OTP ────────────────────────────────────── */}
        {step === 2 && (
          <form onSubmit={handleVerifyOtpSubmit}>
            <div style={{ background: '#f0fdfa', border: '1px solid #ccfbf1', borderRadius: '8px', padding: '1rem', marginBottom: '1.5rem', textAlign: 'center' }}>
              <div style={{ fontSize: '0.85rem', color: '#0f766e', marginBottom: '0.25rem' }}>
                Mã xác nhận đã gửi đến Gmail:
              </div>
              <div style={{ fontSize: '1rem', fontWeight: 800, color: '#0d9488' }}>
                {formData.email}
              </div>
            </div>

            <div className="form-group" style={{ textAlign: 'center' }}>
              <label className="form-label" style={{ fontSize: '0.9rem', marginBottom: '0.75rem' }}>
                Nhập mã OTP 6 chữ số:
              </label>
              <input
                type="text"
                className="form-input"
                style={{
                  textAlign: 'center',
                  fontSize: '1.75rem',
                  fontWeight: 800,
                  letterSpacing: '12px',
                  padding: '0.75rem 1rem',
                  color: '#0d9488',
                  maxWidth: '320px',
                  margin: '0 auto',
                  fontFamily: 'monospace',
                }}
                maxLength={6}
                placeholder="------"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, ''))}
                autoFocus
                required
              />
              <p style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: '0.5rem' }}>
                Mã có hiệu lực trong vòng 10 phút
              </p>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', padding: '0.85rem', fontSize: '1rem', marginTop: '1rem' }}
              disabled={loading || otpCode.length !== 6}
            >
              {loading ? 'Đang kiểm tra...' : 'Xác Nhận & Kích Hoạt Tài Khoản'}
            </button>

            {/* Gửi lại OTP & Quay lại */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.5rem', fontSize: '0.85rem' }}>
              <button
                type="button"
                onClick={() => { setStep(1); setError(null); setSuccessMsg(null); }}
                style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
              >
                <ArrowLeft size={15} /> Sửa email / thông tin
              </button>

              <button
                type="button"
                onClick={handleResendOtp}
                disabled={!canResend || loading}
                style={{
                  background: 'none',
                  border: 'none',
                  color: canResend ? '#0d9488' : '#94a3b8',
                  fontWeight: canResend ? 700 : 400,
                  cursor: canResend ? 'pointer' : 'not-allowed',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                {canResend ? 'Gửi lại mã OTP' : `Gửi lại sau (${countdown}s)`}
              </button>
            </div>
          </form>
        )}

        {/* Footer links */}
        <div style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: '0.875rem', color: '#64748b' }}>
          Đã có tài khoản?{' '}
          <Link to="/login" style={{ color: '#0d9488', fontWeight: 700 }}>
            Đăng nhập ngay
          </Link>
        </div>
      </div>
    </div>
  );
};
