import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { apiRequest } from '../../services/api';
import { UserAvatar } from '../../components/UserAvatar';
import { addDaysLocal, getLocalDateString } from '../../utils/date';
import {
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  RefreshCw,
  Mail,
  User,
} from 'lucide-react';

interface ServiceItem {
  id: number;
  name: string;
  category: string;
  description?: string | null;
  durationMinutes: number;
  price: string;
  rawPrice: number;
  warrantyMonths?: number | null;
}

interface DentistItem {
  id: number;
  fullName: string;
  specialty: string;
  roomNumber?: string;
  experienceYears?: number;
  completedAppointments?: number;
  avatarUrl?: string;
}

interface SlotItem {
  startTime: string;
  endTime: string;
  isAvailable: boolean;
  reason?: string;
}

export const BookingPage: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const paramServiceId = searchParams.get('serviceId');
  const paramDentistId = searchParams.get('dentistId');
  const paramPatientId = searchParams.get('patientId');
  const rescheduleId = searchParams.get('reschedule');
  const isStaffBooking = Boolean(isAuthenticated && user && user.role !== 'PATIENT');

  const [step, setStep] = useState<number>(1);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bookingSuccess, setBookingSuccess] = useState<any | null>(null);

  const [serviceList, setServiceList] = useState<ServiceItem[]>([]);
  const [dentistList, setDentistList] = useState<DentistItem[]>([]);
  const [patientList, setPatientList] = useState<any[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<string>(paramPatientId || '');
  const [serviceCategoryFilter, setServiceCategoryFilter] = useState<string>('ALL');

  const [selectedService, setSelectedService] = useState<ServiceItem | null>(null);
  const [selectedDentist, setSelectedDentist] = useState<DentistItem | null>(null);
  const [preselectedDentist, setPreselectedDentist] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>(() => addDaysLocal(1));
  const [selectedSlot, setSelectedSlot] = useState<string>('');
  const [bookingNotes, setBookingNotes] = useState<string>('');
  const [availableSlots, setAvailableSlots] = useState<SlotItem[]>([]);
  const [rescheduleInfo, setRescheduleInfo] = useState<{
    id: number;
    appointmentCode: string;
    oldDate: string;
    oldTime: string;
  } | null>(null);

  // Tải danh mục dịch vụ & bác sĩ thật từ Backend (kèm xử lý query params & reschedule)
  useEffect(() => {
    const fetchInitialData = async () => {
      setLoadingCatalog(true);
      setCatalogError(null);
      try {
        const [dentistsRes, servicesRes, patientsRes] = await Promise.all([
          apiRequest<any>('/dentists?limit=100'),
          apiRequest<any>('/services?limit=100'),
          isStaffBooking ? apiRequest<any>('/patients?limit=100').catch(() => null) : Promise.resolve(null),
        ]);

        if (patientsRes) {
          const rawPatients = Array.isArray(patientsRes?.data)
            ? patientsRes.data
            : Array.isArray(patientsRes)
            ? patientsRes
            : [];
          setPatientList(rawPatients);
          if (paramPatientId && rawPatients.some((p: any) => String(p.id) === paramPatientId)) {
            setSelectedPatientId(paramPatientId);
          } else if (!paramPatientId && rawPatients.length > 0) {
            setSelectedPatientId((prev) => prev || String(rawPatients[0].id));
          }
        }

        const rawDentists = Array.isArray(dentistsRes?.data)
          ? dentistsRes.data
          : Array.isArray(dentistsRes)
          ? dentistsRes
          : [];
        const mappedDentists: DentistItem[] = rawDentists.map((d: any) => ({
          id: Number(d.id),
          fullName: d.full_name || d.fullName || 'Bác sĩ SmileCare',
          specialty: d.specialty || 'Nha khoa tổng quát',
          roomNumber: d.room_number || d.roomNumber || undefined,
          experienceYears: d.experience_years != null ? Number(d.experience_years) : undefined,
          completedAppointments: d.completed_appointments != null ? Number(d.completed_appointments) : undefined,
          avatarUrl: d.avatar_url || d.avatarUrl || undefined,
        }));

        const rawServices = Array.isArray(servicesRes?.data)
          ? servicesRes.data
          : Array.isArray(servicesRes)
          ? servicesRes
          : [];
        const mappedServices: ServiceItem[] = rawServices.map((s: any) => {
          const numPrice = Number(s.price) || 0;
          return {
            id: Number(s.id),
            name: s.name,
            category: s.category || 'Khám & Điều trị',
            description: s.description || null,
            durationMinutes: Number(s.duration_minutes || s.durationMinutes || 30),
            rawPrice: numPrice,
            price: numPrice > 0 ? `${numPrice.toLocaleString('vi-VN')} đ` : 'Miễn phí',
            warrantyMonths: s.warranty_months != null ? Number(s.warranty_months) : null,
          };
        });

        setDentistList(mappedDentists);
        setServiceList(mappedServices);

        let initialService = mappedServices[0] || null;
        let initialDentist = mappedDentists[0] || null;
        let initialStep = 1;

        if (paramServiceId) {
          const matchedService = mappedServices.find((s) => s.id === Number(paramServiceId));
          if (matchedService) {
            initialService = matchedService;
            initialStep = 2;
          }
        }

        if (paramDentistId) {
          const matchedDentist = mappedDentists.find((d) => d.id === Number(paramDentistId));
          if (matchedDentist) {
            initialDentist = matchedDentist;
            setPreselectedDentist(true);
            initialStep = paramServiceId ? 3 : 1;
          } else {
            setPreselectedDentist(false);
          }
        } else {
          setPreselectedDentist(false);
        }

        if (rescheduleId && isAuthenticated) {
          try {
            const apt = await apiRequest<any>(`/appointments/${rescheduleId}`);
            if (apt) {
              const aptService = mappedServices.find((s) => s.id === Number(apt.service_id));
              const aptDentist = mappedDentists.find((d) => d.id === Number(apt.dentist_id));
              if (aptService) initialService = aptService;
              if (aptDentist) initialDentist = aptDentist;
              const aptDate = String(apt.appointment_date || '').slice(0, 10);
              const today = getLocalDateString();
              if (aptDate && aptDate >= today) {
                setSelectedDate(aptDate);
              }
              setRescheduleInfo({
                id: Number(apt.id),
                appointmentCode: apt.appointment_code,
                oldDate: aptDate,
                oldTime: `${String(apt.start_time || '').slice(0, 5)} - ${String(apt.end_time || '').slice(0, 5)}`,
              });
              initialStep = 3;
            }
          } catch (err: any) {
            setError(err?.message || 'Không thể tải thông tin lịch hẹn cần dời');
          }
        }

        setSelectedService(initialService);
        setSelectedDentist(initialDentist);
        setStep(initialStep);
      } catch (err: any) {
        setCatalogError(err?.message || 'Không thể tải dữ liệu dịch vụ và bác sĩ từ máy chủ');
      } finally {
        setLoadingCatalog(false);
      }
    };

    fetchInitialData();
  }, [paramServiceId, paramDentistId, rescheduleId, isAuthenticated]);

  // Tự động tải danh sách slot thực tế từ Backend
  useEffect(() => {
    const fetchSlots = async () => {
      if (!selectedDentist?.id || !selectedDate || !selectedService?.id) return;
      setLoadingSlots(true);
      setSlotsError(null);
      try {
        const slots = await apiRequest<SlotItem[]>(
          `/appointments/available-slots?dentistId=${selectedDentist.id}&date=${selectedDate}&serviceId=${selectedService.id}`
        );
        if (Array.isArray(slots)) {
          setAvailableSlots(slots);
          const firstAvailable = slots.find((s) => s.isAvailable);
          setSelectedSlot(firstAvailable ? firstAvailable.startTime : '');
        } else {
          setAvailableSlots([]);
          setSelectedSlot('');
        }
      } catch (err: any) {
        setAvailableSlots([]);
        setSelectedSlot('');
        setSlotsError(err?.message || 'Không thể tải khung giờ khám từ máy chủ');
      } finally {
        setLoadingSlots(false);
      }
    };

    fetchSlots();
  }, [selectedDentist, selectedDate, selectedService]);

  const serviceCategories = useMemo(() => {
    const unique = Array.from(new Set(serviceList.map((s) => s.category).filter(Boolean)));
    return ['ALL', ...unique];
  }, [serviceList]);

  const visibleServices = useMemo(() => {
    if (serviceCategoryFilter === 'ALL') return serviceList;
    return serviceList.filter((s) => s.category === serviceCategoryFilter);
  }, [serviceList, serviceCategoryFilter]);

  const handleConfirmBooking = async () => {
    setError(null);
    if (!isAuthenticated) {
      setError('Vui lòng đăng nhập tài khoản trước khi xác nhận đặt lịch để hệ thống chuyển lịch hẹn tới Lễ tân và Bác sĩ.');
      return;
    }
    if (!selectedService) {
      setError('Vui lòng chọn dịch vụ khám trước khi xác nhận.');
      return;
    }
    if (!selectedDentist) {
      setError('Vui lòng chọn bác sĩ trước khi xác nhận lịch hẹn.');
      return;
    }
    if (!selectedSlot) {
      setError('Vui lòng chọn một khung giờ trống trước khi xác nhận.');
      return;
    }
    if (isStaffBooking && !rescheduleInfo && !selectedPatientId) {
      setError('Vui lòng chọn bệnh nhân cần đặt lịch.');
      return;
    }

    setSubmitting(true);
    try {
      if (rescheduleInfo) {
        const res = await apiRequest<any>(`/appointments/${rescheduleInfo.id}/reschedule`, {
          method: 'PUT',
          body: JSON.stringify({
            appointmentDate: selectedDate,
            startTime: selectedSlot,
            reason: bookingNotes.trim() || undefined,
          }),
        });
        setBookingSuccess({
          ...res,
          appointmentCode: rescheduleInfo.appointmentCode,
          isReschedule: true,
        });
      } else {
        const res = await apiRequest<any>('/appointments', {
          method: 'POST',
          body: JSON.stringify({
            dentistId: selectedDentist.id,
            serviceId: selectedService.id,
            appointmentDate: selectedDate,
            startTime: selectedSlot,
            bookingNotes: bookingNotes.trim() || undefined,
            patientId: isStaffBooking ? Number(selectedPatientId) : undefined,
          }),
        });
        setBookingSuccess(res);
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
            {bookingSuccess.isReschedule ? 'Dời Lịch Khám Thành Công!' : 'Đặt Lịch Khám Thành Công!'}
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.95rem', marginBottom: '1.25rem' }}>
            Hệ thống đã xác nhận lịch hẹn của bạn và đồng bộ tới Lễ tân cùng Bác sĩ phụ trách.
          </p>

          {bookingSuccess.emailNotification?.message && (
            <div
              style={{
                padding: '0.85rem 1rem',
                borderRadius: '8px',
                marginBottom: '1.5rem',
                fontSize: '0.88rem',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                background: bookingSuccess.emailNotification.sent ? '#ecfdf5' : '#fffbeb',
                color: bookingSuccess.emailNotification.sent ? '#065f46' : '#92400e',
                border: `1px solid ${bookingSuccess.emailNotification.sent ? '#a7f3d0' : '#fde68a'}`,
              }}
            >
              <Mail size={16} />
              <span>{bookingSuccess.emailNotification.message}</span>
            </div>
          )}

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
                <strong style={{ color: '#0f172a' }}>{selectedService?.name}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '0.8rem' }}>Bác sĩ phụ trách:</span>
                <strong style={{ color: '#0f172a' }}>{selectedDentist?.fullName || 'Chưa chọn'}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '0.8rem' }}>Ngày khám:</span>
                <strong style={{ color: '#0f172a' }}>{bookingSuccess.appointmentDate || selectedDate}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '0.8rem' }}>Giờ hẹn:</span>
                <strong style={{ color: '#0f172a' }}>
                  {bookingSuccess.startTime || selectedSlot}
                  {bookingSuccess.endTime ? ` - ${bookingSuccess.endTime}` : ''}
                </strong>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              onClick={() =>
                navigate(
                  user?.role === 'RECEPTIONIST'
                    ? '/reception/schedule'
                    : user?.role === 'DENTIST'
                    ? '/dentist'
                    : user?.role === 'ADMIN'
                    ? '/admin'
                    : '/my-appointments'
                )
              }
              className="btn btn-primary"
              style={{ padding: '0.75rem 1.5rem' }}
            >
              {isStaffBooking ? 'Về Bảng Điều Khiển' : 'Xem Lịch Hẹn Của Tôi'}
            </button>
            {!bookingSuccess.isReschedule && (
              <button
                onClick={() => {
                  setBookingSuccess(null);
                  setBookingNotes('');
                  setStep(1);
                }}
                className="btn btn-secondary"
              >
                Đặt Thêm Lịch Mới
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container" style={{ padding: '3.5rem 1.5rem', maxWidth: '960px' }}>
      {/* Wizard Header */}
      <div style={{ textAlign: 'center', marginBottom: '2.25rem' }}>
        <h1 style={{ fontSize: '2rem', fontWeight: 800, color: '#0f172a' }}>
          {rescheduleInfo ? `Dời Lịch Hẹn (${rescheduleInfo.appointmentCode})` : 'Đặt Lịch Khám Nha Khoa'}
        </h1>
        <p style={{ color: '#64748b', marginTop: '0.35rem' }}>
          {rescheduleInfo
            ? `Lịch cũ: ${rescheduleInfo.oldDate} (${rescheduleInfo.oldTime}) — Chọn ngày và khung giờ mới bên dưới`
            : 'Chọn dịch vụ, bác sĩ và khung giờ trống thực tế theo thời lượng điều trị'}
        </p>

        {/* Stepper Progress */}
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1.25rem', marginTop: '1.75rem', flexWrap: 'wrap' }}>
          {[
            { num: 1, title: 'Dịch vụ' },
            { num: 2, title: 'Bác sĩ' },
            { num: 3, title: 'Ngày & Giờ' },
            { num: 4, title: 'Xác nhận' },
          ].map((s) => {
            const canClick =
              !rescheduleInfo &&
              (s.num === 1 ||
                (s.num === 2 && Boolean(selectedService)) ||
                (s.num === 3 && Boolean(selectedService && selectedDentist)) ||
                (s.num === 4 && Boolean(selectedService && selectedDentist && selectedSlot)));
            return (
              <button
                key={s.num}
                type="button"
                disabled={!canClick && !(rescheduleInfo && s.num >= 3 && (s.num === 3 || Boolean(selectedSlot)))}
                onClick={() => setStep(s.num)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  background: 'transparent',
                  border: 'none',
                  cursor: canClick || (rescheduleInfo && s.num >= 3) ? 'pointer' : 'default',
                }}
              >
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
              </button>
            );
          })}
        </div>
      </div>

      {rescheduleInfo && (
        <div
          style={{
            padding: '0.85rem 1rem',
            borderRadius: '8px',
            background: '#eff6ff',
            border: '1px solid #bfdbfe',
            color: '#1e40af',
            fontSize: '0.88rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            marginBottom: '1.25rem',
          }}
        >
          <RefreshCw size={16} />
          <span>
            Đang dời lịch cho dịch vụ <strong>{selectedService?.name}</strong> với bác sĩ <strong>{selectedDentist?.fullName}</strong>.
          </span>
        </div>
      )}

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

      {loadingCatalog ? (
        <div className="glass-panel" style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
          Đang tải danh mục dịch vụ và bác sĩ từ hệ thống...
        </div>
      ) : catalogError ? (
        <div className="glass-panel" style={{ padding: '2.5rem', textAlign: 'center', color: '#dc2626' }}>
          <AlertCircle size={28} style={{ margin: '0 auto 0.5rem auto' }} />
          <div style={{ fontWeight: 700 }}>{catalogError}</div>
        </div>
      ) : (
        <>
          {/* Step 1: Select Service */}
          {step === 1 && (
            <div className="animate-fade-in">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0f172a' }}>
                  Bước 1: Chọn Dịch Vụ Cần Thăm Khám
                </h2>
                {selectedDentist && preselectedDentist && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span className="badge badge-info">Bác sĩ đã chọn: {selectedDentist.fullName}</span>
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      style={{ background: 'none', border: 'none', color: '#0d9488', fontSize: '0.82rem', fontWeight: 700, cursor: 'pointer', textDecoration: 'underline' }}
                    >
                      Đổi bác sĩ
                    </button>
                  </div>
                )}
              </div>

              {/* Category Filter */}
              <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '1.25rem' }}>
                {serviceCategories.map((cat) => {
                  const active = serviceCategoryFilter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setServiceCategoryFilter(cat)}
                      className="btn"
                      style={{
                        padding: '0.35rem 0.75rem',
                        fontSize: '0.8rem',
                        background: active ? '#0d9488' : '#ffffff',
                        color: active ? '#ffffff' : '#475569',
                        border: `1px solid ${active ? '#0d9488' : '#cbd5e1'}`,
                      }}
                    >
                      {cat === 'ALL' ? `Tất cả (${serviceList.length})` : cat}
                    </button>
                  );
                })}
              </div>

              {visibleServices.length === 0 ? (
                <div className="glass-panel" style={{ padding: '2.5rem', textAlign: 'center', color: '#64748b' }}>
                  Hiện chưa có dịch vụ nào đang phục vụ.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4">
                  {visibleServices.map((srv) => {
                    const isSelected = selectedService?.id === srv.id;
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
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem', gap: '0.5rem' }}>
                          <span className="badge badge-info">{srv.category}</span>
                          <span style={{ fontSize: '0.8rem', color: '#64748b', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                            <Clock size={13} color="#0d9488" /> {srv.durationMinutes} phút
                          </span>
                        </div>
                        <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0f172a' }}>{srv.name}</h3>
                        {srv.description && (
                          <p style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.3rem', lineHeight: 1.45 }}>
                            {srv.description}
                          </p>
                        )}
                        <div style={{ marginTop: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '1rem', fontWeight: 800, color: '#0d9488' }}>{srv.price}</span>
                          {srv.warrantyMonths != null && srv.warrantyMonths > 0 && (
                            <span style={{ fontSize: '0.75rem', color: '#059669', display: 'inline-flex', alignItems: 'center', gap: '0.2rem', fontWeight: 600 }}>
                              <ShieldCheck size={13} /> BH {srv.warrantyMonths} tháng
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '2rem' }}>
                <button
                  onClick={() => setStep(preselectedDentist && selectedDentist ? 3 : 2)}
                  disabled={!selectedService}
                  className="btn btn-primary"
                  style={{ padding: '0.75rem 1.5rem' }}
                >
                  {preselectedDentist && selectedDentist ? 'Tiếp Tục Chọn Thời Gian' : 'Tiếp Tục Chọn Bác Sĩ'} <ArrowRight size={16} />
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
                      Hiện tại phòng khám chưa có bác sĩ nào đang hoạt động
                    </p>
                    <p style={{ color: '#64748b', fontSize: '0.875rem' }}>
                      Quản trị viên cần tạo và kích hoạt tài khoản Bác sĩ trong trang Quản lý nhân sự trước khi thực hiện đặt lịch.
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
                          padding: '1.4rem',
                          cursor: 'pointer',
                          border: isSelected ? '2px solid #0d9488' : '1px solid #e2e8f0',
                          background: isSelected ? '#f0fdfa' : '#ffffff',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '1rem',
                        }}
                      >
                        <UserAvatar
                          name={dentist.fullName}
                          src={dentist.avatarUrl}
                          size={56}
                          fontSize="1.25rem"
                        />
                        <div style={{ minWidth: 0 }}>
                          <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0f172a' }}>{dentist.fullName}</h3>
                          <p style={{ fontSize: '0.85rem', color: '#0d9488', fontWeight: 600, margin: '0.2rem 0' }}>{dentist.specialty}</p>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.78rem', flexWrap: 'wrap' }}>
                            {dentist.experienceYears != null && dentist.experienceYears > 0 && (
                              <span className="badge badge-success">{dentist.experienceYears} năm kinh nghiệm</span>
                            )}
                            {dentist.roomNumber && <span className="badge badge-info">{dentist.roomNumber}</span>}
                            {dentist.completedAppointments != null && dentist.completedAppointments > 0 && (
                              <span style={{ color: '#64748b' }}>{dentist.completedAppointments} ca đã khám</span>
                            )}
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
                Bước 3: Chọn Ngày Khám &amp; Khung Giờ Trống
              </h2>

              <div className="glass-panel" style={{ padding: '1.75rem', marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '1rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
                  <div className="form-group" style={{ maxWidth: '280px', marginBottom: 0 }}>
                    <label className="form-label">Chọn ngày thăm khám:</label>
                    <input
                      type="date"
                      className="form-input"
                      min={getLocalDateString()}
                      value={selectedDate}
                      onChange={(e) => {
                        if (e.target.value) setSelectedDate(e.target.value);
                      }}
                    />
                  </div>
                </div>

                {/* Chọn nhanh 7 ngày trong tuần (Thứ 2 - Chủ Nhật) */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))', gap: '0.5rem', marginBottom: '1.25rem' }}>
                  {Array.from({ length: 7 }, (_, offset) => {
                    const d = new Date();
                    d.setDate(d.getDate() + offset);
                    const dateVal = getLocalDateString(d);
                    const weekdayNames = ['Chủ Nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
                    const label = offset === 0 ? 'Hôm nay' : offset === 1 ? 'Ngày mai' : weekdayNames[d.getDay()];
                    const shortDate = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
                    const active = selectedDate === dateVal;
                    return (
                      <button
                        key={dateVal}
                        type="button"
                        onClick={() => setSelectedDate(dateVal)}
                        style={{
                          padding: '0.55rem 0.45rem',
                          borderRadius: '8px',
                          border: active ? '2px solid #0d9488' : '1px solid #cbd5e1',
                          background: active ? '#f0fdfa' : '#ffffff',
                          color: active ? '#0f766e' : '#334155',
                          cursor: 'pointer',
                          textAlign: 'center',
                        }}
                      >
                        <div style={{ fontWeight: 700, fontSize: '0.82rem' }}>{label}</div>
                        <div style={{ fontSize: '0.75rem', opacity: 0.8 }}>
                          {weekdayNames[d.getDay()]} • {shortDate}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div style={{ marginTop: '1.25rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <span className="form-label" style={{ marginBottom: 0 }}>
                      Khung giờ khám với {selectedDentist?.fullName || 'Bác sĩ'} ({selectedService?.durationMinutes || 30} phút):
                    </span>
                    {loadingSlots && <span style={{ fontSize: '0.8rem', color: '#0d9488' }}>Đang tải giờ trống...</span>}
                  </div>

                  {slotsError ? (
                    <div style={{ padding: '1.1rem', borderRadius: '8px', background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', fontSize: '0.88rem' }}>
                      {slotsError}
                    </div>
                  ) : availableSlots.length === 0 && !loadingSlots ? (
                    <div style={{ padding: '1.25rem', borderRadius: '8px', background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', fontSize: '0.88rem' }}>
                      <div>
                        Bác sĩ không có ca làm việc hoặc đang nghỉ phép vào ngày <strong>{selectedDate}</strong>. Vui lòng chọn ngày khác hoặc chọn bác sĩ khác.
                      </div>
                      <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() => setSelectedDate(getLocalDateString())}
                          className="btn btn-secondary"
                          style={{ padding: '0.35rem 0.85rem', fontSize: '0.82rem' }}
                        >
                          Chọn Hôm Nay ({getLocalDateString()})
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const base = new Date(`${selectedDate}T00:00:00`);
                            const next = isNaN(base.getTime()) ? new Date() : base;
                            next.setDate(next.getDate() + 1);
                            setSelectedDate(getLocalDateString(next));
                          }}
                          className="btn btn-primary"
                          style={{ padding: '0.35rem 0.85rem', fontSize: '0.82rem' }}
                        >
                          Chọn Ngày Tiếp Theo
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: '0.65rem' }}>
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
                            <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                              {slot.startTime} - {slot.endTime}
                            </div>
                            <div style={{ fontSize: '0.7rem', opacity: isSelected ? 0.9 : 0.75 }}>
                              {slot.isAvailable ? 'Có thể đặt' : slot.reason || 'Kín lịch'}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                {!rescheduleInfo ? (
                  <button onClick={() => setStep(preselectedDentist ? 1 : 2)} className="btn btn-secondary">
                    <ArrowLeft size={16} /> Quay Lại
                  </button>
                ) : (
                  <button onClick={() => navigate('/my-appointments')} className="btn btn-secondary">
                    <ArrowLeft size={16} /> Về Lịch Hẹn Của Tôi
                  </button>
                )}
                <button onClick={() => setStep(4)} disabled={!selectedSlot} className="btn btn-primary" style={{ padding: '0.75rem 1.5rem' }}>
                  Kiểm Tra &amp; Xác Nhận <ArrowRight size={16} />
                </button>
              </div>
            </div>
          )}

          {/* Step 4: Summary & Confirm */}
          {step === 4 && (
            <div className="animate-fade-in">
              <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '1.25rem', color: '#0f172a' }}>
                Bước 4: Kiểm Tra Thông Tin &amp; Xác Nhận Lịch Hẹn
              </h2>

              <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '1.5rem' }}>
                  <div>
                    <span style={{ fontSize: '0.8rem', color: '#64748b' }}>DỊCH VỤ ĐĂNG KÝ:</span>
                    <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0f172a', marginTop: '0.2rem' }}>
                      {selectedService?.name}
                    </div>
                    <div style={{ fontSize: '0.85rem', color: '#0d9488', fontWeight: 600 }}>
                      {selectedService?.price} • {selectedService?.durationMinutes} phút
                    </div>
                  </div>

                  <div>
                    <span style={{ fontSize: '0.8rem', color: '#64748b' }}>BÁC SĨ PHỤ TRÁCH:</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginTop: '0.35rem' }}>
                      <UserAvatar
                        name={selectedDentist?.fullName}
                        src={selectedDentist?.avatarUrl}
                        size={38}
                        fontSize="0.95rem"
                      />
                      <div>
                        <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0f172a' }}>
                          {selectedDentist?.fullName || 'Chưa chọn'}
                        </div>
                        <div style={{ fontSize: '0.82rem', color: '#64748b' }}>
                          {selectedDentist?.specialty || ''} {selectedDentist?.roomNumber ? `(${selectedDentist.roomNumber})` : ''}
                        </div>
                      </div>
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

                {isStaffBooking && !rescheduleInfo && (
                  <div style={{ background: '#f0fdfa', border: '1px solid #99f6e4', padding: '1rem 1.25rem', borderRadius: '10px', marginBottom: '1.25rem' }}>
                    <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: '#0f766e', marginBottom: '0.5rem' }}>
                      <User size={16} /> Đặt lịch cho Bệnh nhân * (Hệ thống sẽ gửi thông báo về Gmail của bệnh nhân)
                    </label>
                    <select
                      className="form-input"
                      value={selectedPatientId}
                      onChange={(e) => setSelectedPatientId(e.target.value)}
                      required
                    >
                      <option value="">-- Chọn bệnh nhân --</option>
                      {patientList.map((pt) => (
                        <option key={pt.id} value={pt.id}>
                          {pt.full_name} ({pt.patient_code}) — {pt.phone}{pt.email ? ` • ${pt.email}` : ' • Chưa có Gmail'}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="form-group" style={{ borderTop: '1px solid #e2e8f0', paddingTop: '1.25rem' }}>
                  <label className="form-label">
                    {rescheduleInfo ? 'Lý do dời lịch (Tùy chọn):' : 'Ghi chú triệu chứng hoặc yêu cầu riêng (Tùy chọn):'}
                  </label>
                  <textarea
                    className="form-textarea"
                    rows={3}
                    placeholder={
                      rescheduleInfo
                        ? 'Ví dụ: Bận lịch công tác đột xuất...'
                        : 'Ví dụ: Răng hàm dưới bên phải bị ê buốt khi uống nước lạnh...'
                    }
                    value={bookingNotes}
                    onChange={(e) => setBookingNotes(e.target.value)}
                  />
                </div>

                {!isAuthenticated && (
                  <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: '1rem', borderRadius: '8px', fontSize: '0.875rem', color: '#92400e', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <span>
                      ⚠️ <strong>Yêu cầu đăng nhập:</strong> Vui lòng đăng nhập tài khoản bệnh nhân để hệ thống lưu lịch hẹn và chuyển trực tiếp tới Lễ tân &amp; Bác sĩ.
                    </span>
                    <Link to="/login?redirect=/booking" className="btn btn-primary" style={{ padding: '0.45rem 1rem', fontSize: '0.85rem' }}>
                      Đăng Nhập Ngay
                    </Link>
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
                  disabled={submitting || !isAuthenticated}
                >
                  {submitting
                    ? 'Hệ thống đang khóa slot & xác nhận...'
                    : rescheduleInfo
                    ? 'Xác Nhận Dời Lịch Khám'
                    : 'Xác Nhận Đặt Lịch Khám'}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
