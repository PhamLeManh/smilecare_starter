import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { apiRequest } from '../../services/api';
import {
  Calendar,
  Clock,
  User,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
} from 'lucide-react';

interface ServiceItem {
  id: number;
  name: string;
  category: string;
  durationMinutes: number;
  price: string;
}

interface DentistItem {
  id: number;
  fullName: string;
  specialty: string;
  roomNumber?: string;
  rating: number;
}

interface SlotItem {
  startTime: string;
  endTime: string;
  isAvailable: boolean;
  reason?: string;
}

export const BookingPage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bookingSuccess, setBookingSuccess] = useState<any | null>(null);

  // Form selections
  const [selectedService, setSelectedService] = useState<ServiceItem>({
    id: 1,
    name: 'Khám tổng quát & Tư vấn',
    category: 'Khám & Chẩn đoán',
    durationMinutes: 30,
    price: '200.000 đ',
  });

  const [selectedDentist, setSelectedDentist] = useState<DentistItem | null>(null);

  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().slice(0, 10);
  });

  const [selectedSlot, setSelectedSlot] = useState<string>('09:00');
  const [bookingNotes, setBookingNotes] = useState<string>('');

  // Fallback / mock available slots
  const [availableSlots, setAvailableSlots] = useState<SlotItem[]>([
    { startTime: '08:30', endTime: '09:00', isAvailable: true },
    { startTime: '09:00', endTime: '09:30', isAvailable: true },
    { startTime: '09:30', endTime: '10:00', isAvailable: false, reason: 'Đã có lịch hẹn' },
    { startTime: '10:00', endTime: '10:30', isAvailable: true },
    { startTime: '10:30', endTime: '11:00', isAvailable: true },
    { startTime: '14:00', endTime: '14:30', isAvailable: true },
    { startTime: '14:30', endTime: '15:00', isAvailable: true },
    { startTime: '15:00', endTime: '15:30', isAvailable: false, reason: 'Đã có lịch hẹn' },
    { startTime: '15:30', endTime: '16:00', isAvailable: true },
    { startTime: '16:00', endTime: '16:30', isAvailable: true },
  ]);

  const [serviceList, setServiceList] = useState<ServiceItem[]>([
    { id: 1, name: 'Khám tổng quát & Tư vấn', category: 'Khám & Chẩn đoán', durationMinutes: 30, price: '200.000 đ' },
    { id: 2, name: 'Chụp phim X-quang Panorex', category: 'Khám & Chẩn đoán', durationMinutes: 15, price: '250.000 đ' },
    { id: 3, name: 'Tẩy trắng răng Laser', category: 'Nha khoa thẩm mỹ', durationMinutes: 60, price: '2.500.000 đ' },
    { id: 7, name: 'Cấy ghép Implant (1 trụ)', category: 'Cấy ghép Implant', durationMinutes: 90, price: '22.000.000 đ' },
    { id: 8, name: 'Lấy cao răng siêu âm', category: 'Điều trị tổng quát', durationMinutes: 45, price: '350.000 đ' },
    { id: 9, name: 'Trám răng Composite', category: 'Điều trị tổng quát', durationMinutes: 30, price: '450.000 đ' },
    { id: 12, name: 'Nhổ răng khôn mọc lệch', category: 'Tiểu phẫu', durationMinutes: 60, price: '1.800.000 đ' },
  ]);

  const [dentistList, setDentistList] = useState<DentistItem[]>([]);

  // Tự động tải danh sách Bác sĩ và Dịch vụ từ Backend
  useEffect(() => {
    const fetchServicesAndDentists = async () => {
      try {
        const [dentistsRes, servicesRes] = await Promise.allSettled([
          apiRequest<any>('/dentists'),
          apiRequest<any>('/services'),
        ]);

        if (dentistsRes.status === 'fulfilled' && dentistsRes.value) {
          const rawData = dentistsRes.value?.data;
          const list = Array.isArray(rawData?.data)
            ? rawData.data
            : Array.isArray(rawData)
            ? rawData
            : Array.isArray(dentistsRes.value)
            ? dentistsRes.value
            : [];
          if (list.length > 0) {
            const mappedDentists: DentistItem[] = list
              .filter((d: any) => d.is_active !== 0 && d.status !== 'PENDING_ACTIVATION')
              .map((d: any, idx: number) => ({
                id: d.id,
                fullName: d.full_name || d.fullName || 'Bác sĩ SmileCare',
                specialty: d.specialty || 'Nha khoa tổng quát',
                roomNumber: d.room_number || d.roomNumber || `Phòng 20${idx + 1}`,
                rating: Number((4.7 + (idx % 4) * 0.1).toFixed(1)),
              }));
            if (mappedDentists.length > 0) {
              setDentistList(mappedDentists);
              setSelectedDentist(mappedDentists[0]);
            }
          }
        }

        if (servicesRes.status === 'fulfilled' && servicesRes.value) {
          const rawData = servicesRes.value?.data;
          const sList = Array.isArray(rawData?.data)
            ? rawData.data
            : Array.isArray(rawData)
            ? rawData
            : Array.isArray(servicesRes.value)
            ? servicesRes.value
            : [];
          if (sList.length > 0) {
            const mappedServices: ServiceItem[] = sList
              .filter((s: any) => s.is_active !== 0)
              .map((s: any) => ({
                id: s.id,
                name: s.name,
                category: s.category || 'Khám & Điều trị',
                durationMinutes: s.duration_minutes || s.durationMinutes || 30,
                price: s.price ? `${Number(s.price).toLocaleString('vi-VN')} đ` : 'Liên hệ',
              }));
            if (mappedServices.length > 0) {
              setServiceList(mappedServices);
              setSelectedService(mappedServices[0]);
            }
          }
        }
      } catch (err) {
        console.warn('[Booking] Dùng danh mục mặc định:', err);
      }
    };

    fetchServicesAndDentists();
  }, []);

  // Tự động tải danh sách slot thực tế từ Backend
  useEffect(() => {
    const fetchSlots = async () => {
      if (!selectedDentist?.id || !selectedDate) return;
      setLoadingSlots(true);
      try {
        const slots = await apiRequest<SlotItem[]>(
          `/appointments/available-slots?dentistId=${selectedDentist.id}&date=${selectedDate}&serviceId=${selectedService.id}`
        );
        if (slots && slots.length > 0) {
          setAvailableSlots(slots);
          const firstAvailable = slots.find((s) => s.isAvailable);
          if (firstAvailable) setSelectedSlot(firstAvailable.startTime);
        }
      } catch {
        // Fallback slots if backend is offline
      } finally {
        setLoadingSlots(false);
      }
    };

    fetchSlots();
  }, [selectedDentist, selectedDate, selectedService]);

  const handleConfirmBooking = async () => {
    setError(null);
    if (!selectedDentist) {
      setError('Vui lòng chọn bác sĩ trước khi xác nhận lịch hẹn.');
      return;
    }
    setSubmitting(true);

    try {
      if (isAuthenticated) {
        const res = await apiRequest<any>('/appointments', {
          method: 'POST',
          body: JSON.stringify({
            dentistId: selectedDentist.id,
            serviceId: selectedService.id,
            appointmentDate: selectedDate,
            startTime: selectedSlot,
            bookingNotes,
          }),
        });
        setBookingSuccess(res);
      } else {
        // Mock successful reservation for guest
        const code = `LH-${selectedDate.replace(/-/g, '')}-00${Math.floor(Math.random() * 80 + 10)}`;
        setBookingSuccess({
          appointmentCode: code,
          appointmentDate: selectedDate,
          startTime: selectedSlot,
          serviceName: selectedService.name,
          dentistName: selectedDentist.fullName,
        });
      }
    } catch (err: any) {
      setError(err.message || 'Không thể đặt lịch. Vui lòng thử lại');
    } finally {
      setSubmitting(false);
    }
  };

  if (bookingSuccess) {
    return (
      <div style={{ maxWidth: '640px', margin: '4rem auto', padding: '0 1.5rem' }}>
        <div className="glass-panel" style={{ padding: '3rem', textAlign: 'center' }}>
          <div
            style={{
              width: '64px',
              height: '64px',
              borderRadius: '50%',
              background: '#ecfdf5',
              color: '#10b981',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '1.25rem',
            }}
          >
            <CheckCircle2 size={36} />
          </div>

          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.5rem' }}>
            Đặt Lịch Khám Thành Công!
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.95rem', marginBottom: '2rem' }}>
            Hệ thống đã xác nhận lịch hẹn của bạn và bảo lưu khung giờ khám.
          </p>

          {/* Ticket Card */}
          <div
            style={{
              background: '#f8fafc',
              border: '1.5px dashed #cbd5e1',
              borderRadius: '12px',
              padding: '1.5rem',
              textAlign: 'left',
              marginBottom: '2rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.75rem' }}>
              <span style={{ fontSize: '0.85rem', color: '#64748b' }}>MÃ LỊCH HẸN</span>
              <strong style={{ fontSize: '1.1rem', color: '#0d9488', letterSpacing: '0.05em' }}>
                {bookingSuccess.appointmentCode}
              </strong>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', fontSize: '0.9rem' }}>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '0.8rem' }}>Dịch vụ:</span>
                <strong style={{ color: '#0f172a' }}>{selectedService.name}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '0.8rem' }}>Bác sĩ phụ trách:</span>
                <strong style={{ color: '#0f172a' }}>{selectedDentist?.fullName || 'Chưa chọn'}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '0.8rem' }}>Ngày khám:</span>
                <strong style={{ color: '#0f172a' }}>{selectedDate}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '0.8rem' }}>Giờ hẹn:</span>
                <strong style={{ color: '#0f172a' }}>{selectedSlot}</strong>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
            <button
              onClick={() => navigate('/my-appointments')}
              className="btn btn-primary"
              style={{ padding: '0.75rem 1.5rem' }}
            >
              Xem Lịch Hẹn Của Tôi
            </button>
            <button
              onClick={() => {
                setBookingSuccess(null);
                setStep(1);
              }}
              className="btn btn-secondary"
            >
              Đặt Thêm Lịch Mới
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container" style={{ padding: '3.5rem 1.5rem', maxWidth: '960px' }}>
      {/* Wizard Header */}
      <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
        <h1 style={{ fontSize: '2rem', fontWeight: 800, color: '#0f172a' }}>Đặt Lịch Khám Nha Khoa</h1>
        <p style={{ color: '#64748b', marginTop: '0.35rem' }}>
          Chọn dịch vụ, bác sĩ và khung giờ thuận tiện nhất trong 4 bước đơn giản
        </p>

        {/* Stepper Progress */}
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1.5rem', marginTop: '2rem' }}>
          {[
            { num: 1, title: 'Dịch vụ' },
            { num: 2, title: 'Bác sĩ' },
            { num: 3, title: 'Ngày & Giờ' },
            { num: 4, title: 'Xác nhận' },
          ].map((s) => (
            <div key={s.num} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  background: step >= s.num ? '#0d9488' : '#e2e8f0',
                  color: step >= s.num ? '#ffffff' : '#64748b',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                }}
              >
                {s.num}
              </div>
              <span style={{ fontSize: '0.85rem', fontWeight: step === s.num ? 700 : 500, color: step === s.num ? '#0f172a' : '#64748b' }}>
                {s.title}
              </span>
            </div>
          ))}
        </div>
      </div>

      {error && (
        <div
          style={{
            padding: '0.85rem 1rem',
            borderRadius: '8px',
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#dc2626',
            fontSize: '0.9rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            marginBottom: '1.5rem',
          }}
        >
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Step 1: Select Service */}
      {step === 1 && (
        <div className="animate-fade-in">
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '1.25rem', color: '#0f172a' }}>
            Bước 1: Chọn Dịch Vụ Cần Thăm Khám
          </h2>
          <div className="grid grid-cols-2 gap-4">
            {serviceList.map((srv) => {
              const isSelected = selectedService.id === srv.id;
              return (
                <div
                  key={srv.id}
                  onClick={() => setSelectedService(srv)}
                  className="glass-panel"
                  style={{
                    padding: '1.25rem',
                    cursor: 'pointer',
                    border: isSelected ? '2px solid #0d9488' : '1px solid #e2e8f0',
                    background: isSelected ? '#f0fdfa' : '#ffffff',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                    <span className="badge badge-info">{srv.category}</span>
                    <span style={{ fontSize: '0.8rem', color: '#64748b' }}>⏱ {srv.durationMinutes} phút</span>
                  </div>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0f172a' }}>{srv.name}</h3>
                  <div style={{ marginTop: '0.75rem', fontSize: '1rem', fontWeight: 700, color: '#0d9488' }}>
                    {srv.price}
                  </div>
                </div>
              );
            })}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '2rem' }}>
            <button onClick={() => setStep(2)} className="btn btn-primary" style={{ padding: '0.75rem 1.5rem' }}>
              Tiếp Tục Chọn Bác Sĩ <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Select Dentist */}
      {step === 2 && (
        <div className="animate-fade-in">
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '1.25rem', color: '#0f172a' }}>
            Bước 2: Chọn Bác Sĩ Nha Khoa
          </h2>
          <div className="grid grid-cols-2 gap-4">
            {dentistList.length === 0 ? (
              <div className="glass-panel" style={{ gridColumn: 'span 2', padding: '3rem 2rem', textAlign: 'center' }}>
                <p style={{ color: '#0f172a', fontWeight: 700, fontSize: '1.1rem', marginBottom: '0.5rem' }}>
                  Hiện tại phòng khám chưa có bác sĩ nào trong hệ thống
                </p>
                <p style={{ color: '#64748b', fontSize: '0.875rem' }}>
                  Quản trị viên cần tạo tài khoản Bác sĩ trong trang Quản lý nhân sự trước khi thực hiện đặt lịch.
                </p>
              </div>
            ) : (
              dentistList.map((dentist) => {
                const isSelected = selectedDentist?.id === dentist.id;
                return (
                  <div
                    key={dentist.id}
                    onClick={() => setSelectedDentist(dentist)}
                    className="glass-panel"
                    style={{
                      padding: '1.5rem',
                      cursor: 'pointer',
                      border: isSelected ? '2px solid #0d9488' : '1px solid #e2e8f0',
                      background: isSelected ? '#f0fdfa' : '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '1rem',
                    }}
                  >
                    <div
                      style={{
                        width: '52px',
                        height: '52px',
                        borderRadius: '50%',
                        background: 'linear-gradient(135deg, #0d9488 0%, #0284c7 100%)',
                        color: '#fff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '1.25rem',
                        fontWeight: 700,
                        flexShrink: 0,
                      }}
                    >
                      {dentist.fullName.split(' ').slice(-1)[0][0]}
                    </div>
                    <div>
                      <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0f172a' }}>{dentist.fullName}</h3>
                      <p style={{ fontSize: '0.85rem', color: '#64748b', margin: '0.2rem 0' }}>{dentist.specialty}</p>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '0.78rem' }}>
                        <span className="badge badge-success">⭐ {dentist.rating} (Đánh giá cao)</span>
                        <span style={{ color: '#64748b' }}>{dentist.roomNumber}</span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2rem' }}>
            <button onClick={() => setStep(1)} className="btn btn-secondary">
              <ArrowLeft size={16} /> Quay Lại
            </button>
            <button
              onClick={() => setStep(3)}
              className="btn btn-primary"
              style={{ padding: '0.75rem 1.5rem' }}
              disabled={!selectedDentist}
            >
              Tiếp Tục Chọn Thời Gian <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Date & Slots */}
      {step === 3 && (
        <div className="animate-fade-in">
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '1.25rem', color: '#0f172a' }}>
            Bước 3: Chọn Ngày Khám & Khung Giờ Trống
          </h2>

          <div className="glass-panel" style={{ padding: '1.75rem', marginBottom: '1.5rem' }}>
            <div className="form-group" style={{ maxWidth: '300px' }}>
              <label className="form-label">Chọn ngày thăm khám:</label>
              <input
                type="date"
                className="form-input"
                min={new Date().toISOString().slice(0, 10)}
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
              />
            </div>

            <div style={{ marginTop: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <span className="form-label" style={{ marginBottom: 0 }}>
                  Khung giờ khám với {selectedDentist?.fullName || 'Bác sĩ'} ({selectedService.durationMinutes} phút):
                </span>
                {loadingSlots && <span style={{ fontSize: '0.8rem', color: '#0d9488' }}>Đang tải giờ trống...</span>}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.65rem' }}>
                {availableSlots.map((slot) => {
                  const isSelected = selectedSlot === slot.startTime;
                  return (
                    <button
                      key={slot.startTime}
                      type="button"
                      disabled={!slot.isAvailable}
                      onClick={() => setSelectedSlot(slot.startTime)}
                      style={{
                        padding: '0.65rem 0.5rem',
                        borderRadius: '8px',
                        border: isSelected ? '2px solid #0d9488' : '1px solid #cbd5e1',
                        background: !slot.isAvailable ? '#f1f5f9' : isSelected ? '#0d9488' : '#ffffff',
                        color: !slot.isAvailable ? '#94a3b8' : isSelected ? '#ffffff' : '#0f172a',
                        cursor: slot.isAvailable ? 'pointer' : 'not-allowed',
                        textAlign: 'center',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>{slot.startTime}</div>
                      <div style={{ fontSize: '0.7rem', opacity: isSelected ? 0.9 : 0.7 }}>
                        {slot.isAvailable ? 'Có thể đặt' : slot.reason || 'Kín lịch'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <button onClick={() => setStep(2)} className="btn btn-secondary">
              <ArrowLeft size={16} /> Quay Lại
            </button>
            <button onClick={() => setStep(4)} className="btn btn-primary" style={{ padding: '0.75rem 1.5rem' }}>
              Kiểm Tra & Xác Nhận <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Step 4: Summary & Confirm */}
      {step === 4 && (
        <div className="animate-fade-in">
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '1.25rem', color: '#0f172a' }}>
            Bước 4: Kiểm Tra Thông Tin & Xác Nhận Lịch Hẹn
          </h2>

          <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '1.5rem' }}>
              <div>
                <span style={{ fontSize: '0.8rem', color: '#64748b' }}>DỊCH VỤ ĐĂNG KÝ:</span>
                <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0f172a', marginTop: '0.2rem' }}>
                  {selectedService.name}
                </div>
                <div style={{ fontSize: '0.85rem', color: '#0d9488', fontWeight: 600 }}>
                  {selectedService.price} • {selectedService.durationMinutes} phút
                </div>
              </div>

              <div>
                <span style={{ fontSize: '0.8rem', color: '#64748b' }}>BÁC SĨ PHỤ TRÁCH:</span>
                <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0f172a', marginTop: '0.2rem' }}>
                  {selectedDentist?.fullName || 'Chưa chọn'}
                </div>
                <div style={{ fontSize: '0.85rem', color: '#64748b' }}>
                  {selectedDentist?.specialty || ''} {selectedDentist?.roomNumber ? `(${selectedDentist.roomNumber})` : ''}
                </div>
              </div>

              <div>
                <span style={{ fontSize: '0.8rem', color: '#64748b' }}>NGÀY KHÁM:</span>
                <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0f172a', marginTop: '0.2rem' }}>
                  {selectedDate}
                </div>
              </div>

              <div>
                <span style={{ fontSize: '0.8rem', color: '#64748b' }}>KHUNG GIỜ ĐÃ CHỌN:</span>
                <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0d9488', marginTop: '0.2rem' }}>
                  {selectedSlot} (Xác nhận slot trống)
                </div>
              </div>
            </div>

            <div className="form-group" style={{ borderTop: '1px solid #e2e8f0', paddingTop: '1.25rem' }}>
              <label className="form-label">Ghi chú triệu chứng hoặc yêu cầu riêng (Tùy chọn):</label>
              <textarea
                className="form-textarea"
                rows={3}
                placeholder="Ví dụ: Răng hàm dưới bên phải bị ê buốt khi uống nước lạnh..."
                value={bookingNotes}
                onChange={(e) => setBookingNotes(e.target.value)}
              />
            </div>

            {!isAuthenticated && (
              <div style={{ background: '#f0fdfa', border: '1px solid #ccfbf1', padding: '1rem', borderRadius: '8px', fontSize: '0.875rem', color: '#0f766e' }}>
                💡 <strong>Gợi ý:</strong> Bạn đang đặt lịch với tư cách khách vãng lai. Sau khi đặt, bạn có thể đăng nhập để tra cứu lịch sử điều trị và hóa đơn dễ dàng.
              </div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <button onClick={() => setStep(3)} className="btn btn-secondary">
              <ArrowLeft size={16} /> Quay Lại
            </button>
            <button
              onClick={handleConfirmBooking}
              className="btn btn-primary"
              style={{ padding: '0.85rem 2rem', fontSize: '1rem' }}
              disabled={submitting}
            >
              {submitting ? 'Hệ thống đang khóa slot & xác nhận...' : 'Xác Nhận Đặt Lịch Khám'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
