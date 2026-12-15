import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  HeartHandshake,
  CheckCircle2,
  Clock,
  Calendar,
  Plus,
  Trash2,
  Search,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { apiRequest } from '../../services/api';
import { UserAvatar } from '../../components/UserAvatar';
import { getLocalDateString } from '../../utils/date';
import { ALL_ADULT_TEETH, TOOTH_SURFACES, formatCurrencyVND } from './clinicalConstants';

interface DraftSession {
  title: string;
  serviceId: string;
  toothCode: string;
  toothSurface: string;
  scheduledDate: string;
  estimatedCost: number;
  notes: string;
}

const PLAN_STATUS_LABELS: Record<string, { label: string; badge: string }> = {
  DRAFT: { label: 'Bản nháp', badge: 'badge-neutral' },
  ACTIVE: { label: 'Đang điều trị', badge: 'badge-warning' },
  COMPLETED: { label: 'Đã hoàn thành', badge: 'badge-success' },
  CANCELLED: { label: 'Đã hủy', badge: 'badge-danger' },
};

const SESSION_STATUS_OPTIONS = [
  { value: 'PENDING', label: 'Chờ lên lịch', badge: 'badge-neutral' },
  { value: 'SCHEDULED', label: 'Đã hẹn lịch', badge: 'badge-info' },
  { value: 'IN_PROGRESS', label: 'Đang thực hiện', badge: 'badge-warning' },
  { value: 'COMPLETED', label: 'Đã hoàn thành', badge: 'badge-success' },
  { value: 'SKIPPED', label: 'Bỏ qua', badge: 'badge-neutral' },
];

export const DentistTreatmentPlansPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const paramPatientId = searchParams.get('patientId') || '';
  const paramEncounterId = searchParams.get('encounterId') || '';
  const paramToothCode = searchParams.get('toothCode') || '';

  const [plans, setPlans] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modal tạo phác đồ mới
  const [showCreateModal, setShowCreateModal] = useState(Boolean(paramPatientId || paramToothCode));
  const [planForm, setPlanForm] = useState({
    patientId: paramPatientId,
    encounterId: paramEncounterId,
    title: paramToothCode ? `Phác đồ điều trị Răng #${paramToothCode}` : '',
    diagnosis: '',
    status: 'ACTIVE',
    notes: '',
  });
  const [draftSessions, setDraftSessions] = useState<DraftSession[]>([
    {
      title: 'Buổi 1: Thăm khám, chụp phim & xử lý bước đầu',
      serviceId: '',
      toothCode: paramToothCode,
      toothSurface: '',
      scheduledDate: getLocalDateString(),
      estimatedCost: 0,
      notes: '',
    },
    {
      title: 'Buổi 2: Điều trị chính & hoàn tất',
      serviceId: '',
      toothCode: paramToothCode,
      toothSurface: '',
      scheduledDate: '',
      estimatedCost: 0,
      notes: '',
    },
  ]);

  // Modal thêm buổi bổ sung cho phác đồ có sẵn
  const [addSessionPlanId, setAddSessionPlanId] = useState<number | null>(null);
  const [newSessionForm, setNewSessionForm] = useState<DraftSession>({
    title: '',
    serviceId: '',
    toothCode: '',
    toothSurface: '',
    scheduledDate: '',
    estimatedCost: 0,
    notes: '',
  });

  // Modal đặt lịch hẹn nhanh cho 1 buổi điều trị
  const [scheduleTarget, setScheduleTarget] = useState<{ plan: any; session: any } | null>(null);
  const [scheduleDate, setScheduleDate] = useState(getLocalDateString());
  const [scheduleSlots, setScheduleSlots] = useState<any[]>([]);
  const [selectedSlotTime, setSelectedSlotTime] = useState('');
  const [loadingSlots, setLoadingSlots] = useState(false);

  const showToast = (type: 'success' | 'error', text: string) => {
    setBanner({ type, text });
    setTimeout(() => setBanner(null), 4000);
  };

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [planRes, patRes, srvRes] = await Promise.allSettled([
        apiRequest<any>('/treatment-plans'),
        apiRequest<any>('/patients?limit=100'),
        apiRequest<any>('/services'),
      ]);

      if (planRes.status === 'fulfilled') {
        setPlans(Array.isArray(planRes.value) ? planRes.value : planRes.value?.data || []);
      }
      if (patRes.status === 'fulfilled') {
        const list = Array.isArray(patRes.value?.data) ? patRes.value.data : Array.isArray(patRes.value) ? patRes.value : [];
        setPatients(list);
      }
      if (srvRes.status === 'fulfilled') {
        const list = Array.isArray(srvRes.value?.services)
          ? srvRes.value.services
          : Array.isArray(srvRes.value?.data)
          ? srvRes.value.data
          : Array.isArray(srvRes.value)
          ? srvRes.value
          : [];
        setServices(list);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Nạp khung giờ trống khi mở modal đặt lịch cho buổi điều trị
  useEffect(() => {
    if (!scheduleTarget || !scheduleDate) return;
    setLoadingSlots(true);
    setSelectedSlotTime('');
    const dentistId = scheduleTarget.plan.dentist_id;
    const serviceId = scheduleTarget.session.service_id;
    const url = `/appointments/available-slots?dentistId=${dentistId}&date=${scheduleDate}${serviceId ? `&serviceId=${serviceId}` : ''}`;

    apiRequest<any>(url)
      .then((res) => {
        const list = Array.isArray(res) ? res : res?.data || [];
        const available = list.filter((s: any) => s.isAvailable);
        setScheduleSlots(available);
        if (available.length > 0) setSelectedSlotTime(available[0].startTime);
      })
      .catch(() => setScheduleSlots([]))
      .finally(() => setLoadingSlots(false));
  }, [scheduleTarget, scheduleDate]);

  const handleDraftSessionServiceChange = (idx: number, serviceId: string) => {
    const srv = services.find((s) => String(s.id) === serviceId);
    setDraftSessions((prev) =>
      prev.map((item, i) =>
        i === idx
          ? {
              ...item,
              serviceId,
              title: item.title || (srv ? srv.name : ''),
              estimatedCost: srv ? Number(srv.price || 0) : item.estimatedCost,
            }
          : item
      )
    );
  };

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!planForm.patientId) {
      showToast('error', 'Vui lòng chọn bệnh nhân');
      return;
    }
    if (!planForm.title.trim()) {
      showToast('error', 'Vui lòng nhập tên phác đồ điều trị');
      return;
    }

    setSaving(true);
    try {
      await apiRequest('/treatment-plans', {
        method: 'POST',
        body: JSON.stringify({
          patientId: Number(planForm.patientId),
          encounterId: planForm.encounterId ? Number(planForm.encounterId) : undefined,
          title: planForm.title,
          diagnosis: planForm.diagnosis || undefined,
          status: planForm.status,
          notes: planForm.notes || undefined,
          sessions: draftSessions.map((s, idx) => ({
            sessionNumber: idx + 1,
            title: s.title,
            serviceId: s.serviceId ? Number(s.serviceId) : undefined,
            toothCode: s.toothCode || undefined,
            toothSurface: s.toothSurface || undefined,
            scheduledDate: s.scheduledDate || undefined,
            estimatedCost: Number(s.estimatedCost || 0),
            notes: s.notes || undefined,
          })),
        }),
      });
      setShowCreateModal(false);
      showToast('success', 'Đã tạo phác đồ điều trị nhiều buổi thành công!');
      await fetchData();
    } catch (err: any) {
      showToast('error', err.message || 'Không thể tạo phác đồ điều trị');
    } finally {
      setSaving(false);
    }
  };

  const handleSessionStatusChange = async (planId: number, sessionId: number, status: string) => {
    try {
      await apiRequest(`/treatment-plans/${planId}/sessions/${sessionId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await fetchData();
      showToast('success', 'Đã cập nhật tiến độ buổi điều trị');
    } catch (err: any) {
      showToast('error', err.message || 'Không thể cập nhật buổi điều trị');
    }
  };

  const handlePlanStatusChange = async (planId: number, status: string) => {
    try {
      await apiRequest(`/treatment-plans/${planId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await fetchData();
      showToast('success', 'Đã cập nhật trạng thái phác đồ');
    } catch (err: any) {
      showToast('error', err.message || 'Không thể cập nhật phác đồ');
    }
  };

  const handleAddSessionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addSessionPlanId || !newSessionForm.title.trim()) return;
    setSaving(true);
    try {
      await apiRequest(`/treatment-plans/${addSessionPlanId}/sessions`, {
        method: 'POST',
        body: JSON.stringify({
          title: newSessionForm.title,
          serviceId: newSessionForm.serviceId ? Number(newSessionForm.serviceId) : undefined,
          toothCode: newSessionForm.toothCode || undefined,
          toothSurface: newSessionForm.toothSurface || undefined,
          scheduledDate: newSessionForm.scheduledDate || undefined,
          estimatedCost: Number(newSessionForm.estimatedCost || 0),
          notes: newSessionForm.notes || undefined,
        }),
      });
      setAddSessionPlanId(null);
      setNewSessionForm({
        title: '',
        serviceId: '',
        toothCode: '',
        toothSurface: '',
        scheduledDate: '',
        estimatedCost: 0,
        notes: '',
      });
      await fetchData();
      showToast('success', 'Đã thêm buổi điều trị mới vào phác đồ');
    } catch (err: any) {
      showToast('error', err.message || 'Không thể thêm buổi mới');
    } finally {
      setSaving(false);
    }
  };

  const handleScheduleSessionAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduleTarget || !selectedSlotTime) {
      showToast('error', 'Vui lòng chọn khung giờ trống');
      return;
    }
    setSaving(true);
    try {
      const res = await apiRequest<any>(
        `/treatment-plans/${scheduleTarget.plan.id}/sessions/${scheduleTarget.session.id}/schedule`,
        {
          method: 'POST',
          body: JSON.stringify({
            appointmentDate: scheduleDate,
            startTime: selectedSlotTime,
            serviceId: scheduleTarget.session.service_id || undefined,
          }),
        }
      );
      setScheduleTarget(null);
      await fetchData();
      const emailMsg = res?.appointment?.emailNotification?.message;
      showToast(
        'success',
        emailMsg
          ? `Đã đặt lịch hẹn tái khám cho buổi điều trị! (${emailMsg})`
          : 'Đã đặt lịch hẹn tái khám cho buổi điều trị!'
      );
    } catch (err: any) {
      showToast('error', err.message || 'Không thể đặt lịch cho buổi này');
    } finally {
      setSaving(false);
    }
  };

  const filteredPlans = plans.filter((p) => {
    if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      String(p.title || '').toLowerCase().includes(q) ||
      String(p.plan_code || '').toLowerCase().includes(q) ||
      String(p.patient_name || '').toLowerCase().includes(q) ||
      String(p.patient_code || '').toLowerCase().includes(q)
    );
  });

  const draftTotalCost = draftSessions.reduce((sum, s) => sum + Number(s.estimatedCost || 0), 0);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>
            Kế Hoạch Điều Trị Nhiều Buổi (Treatment Plans)
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
            Thiết lập lộ trình điều trị nhiều giai đoạn, theo dõi tiến độ từng buổi và đặt lịch tái khám trực tiếp
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button type="button" onClick={fetchData} className="btn btn-secondary">
            <RefreshCw size={15} /> Làm mới
          </button>
          <button type="button" onClick={() => setShowCreateModal(true)} className="btn btn-primary">
            <Plus size={16} /> Lập Phác Đồ Mới Cho Bệnh Nhân
          </button>
        </div>
      </div>

      {/* Bộ lọc */}
      <div className="glass-panel" style={{ padding: '1rem 1.25rem', marginBottom: '1.25rem', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: '240px', maxWidth: '380px' }}>
          <Search size={15} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
          <input
            className="form-input"
            style={{ paddingLeft: '2.2rem' }}
            placeholder="Tìm theo tên phác đồ, mã PD, bệnh nhân..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
          {[
            { id: 'ALL', label: `Tất cả (${plans.length})` },
            { id: 'ACTIVE', label: 'Đang điều trị' },
            { id: 'COMPLETED', label: 'Hoàn thành' },
            { id: 'DRAFT', label: 'Nháp' },
            { id: 'CANCELLED', label: 'Đã hủy' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className="btn"
              style={{
                background: statusFilter === tab.id ? '#0d9488' : '#f1f5f9',
                color: statusFilter === tab.id ? '#fff' : '#475569',
                fontSize: '0.8rem',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {banner && (
        <div
          style={{
            padding: '0.85rem 1rem',
            background: banner.type === 'success' ? '#ecfdf5' : '#fef2f2',
            color: banner.type === 'success' ? '#065f46' : '#991b1b',
            borderRadius: '8px',
            marginBottom: '1.25rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontWeight: 600,
          }}
        >
          {banner.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          {banner.text}
        </div>
      )}

      {/* Modal lập phác đồ mới */}
      {showCreateModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1rem',
          }}
        >
          <div className="glass-panel" style={{ width: '100%', maxWidth: '820px', maxHeight: '90vh', overflowY: 'auto', padding: '1.75rem', background: '#fff' }}>
            <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0f172a', marginBottom: '1rem' }}>
              Lập Phác Đồ Điều Trị Nhiều Buổi
            </h2>

            <form onSubmit={handleCreatePlan}>
              <div className="grid grid-cols-2 gap-4">
                <div className="form-group">
                  <label className="form-label">Bệnh nhân *</label>
                  <select
                    className="form-input"
                    value={planForm.patientId}
                    onChange={(e) => setPlanForm((p) => ({ ...p, patientId: e.target.value }))}
                    required
                  >
                    <option value="">-- Chọn bệnh nhân --</option>
                    {patients.map((pt) => (
                      <option key={pt.id} value={pt.id}>
                        {pt.full_name} ({pt.patient_code}) — {pt.phone}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Trạng thái khởi tạo</label>
                  <select
                    className="form-input"
                    value={planForm.status}
                    onChange={(e) => setPlanForm((p) => ({ ...p, status: e.target.value }))}
                  >
                    <option value="ACTIVE">Đang điều trị (Bệnh nhân nhìn thấy ngay)</option>
                    <option value="DRAFT">Bản nháp (Chỉ bác sĩ xem)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="form-group">
                  <label className="form-label">Tên phác đồ điều trị *</label>
                  <input
                    className="form-input"
                    placeholder="VD: Điều trị tủy & Bọc mão sứ răng 36"
                    value={planForm.title}
                    onChange={(e) => setPlanForm((p) => ({ ...p, title: e.target.value }))}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Chẩn đoán chính</label>
                  <input
                    className="form-input"
                    placeholder="VD: Viêm tủy cấp răng 36 / Mất răng 46"
                    value={planForm.diagnosis}
                    onChange={(e) => setPlanForm((p) => ({ ...p, diagnosis: e.target.value }))}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Ghi chú tổng quát &amp; tiên lượng</label>
                <textarea
                  className="form-textarea"
                  rows={2}
                  value={planForm.notes}
                  onChange={(e) => setPlanForm((p) => ({ ...p, notes: e.target.value }))}
                />
              </div>

              {/* Builder các buổi */}
              <div style={{ marginTop: '1rem', marginBottom: '1.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <h3 style={{ fontSize: '1rem', fontWeight: 800, margin: 0 }}>
                    Lộ Trình Các Buổi ({draftSessions.length} buổi) • Tổng dự toán: <span style={{ color: '#0d9488' }}>{formatCurrencyVND(draftTotalCost)}</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftSessions((prev) => [
                        ...prev,
                        {
                          title: `Buổi ${prev.length + 1}: `,
                          serviceId: '',
                          toothCode: paramToothCode,
                          toothSurface: '',
                          scheduledDate: '',
                          estimatedCost: 0,
                          notes: '',
                        },
                      ])
                    }
                    className="btn btn-secondary"
                    style={{ fontSize: '0.8rem' }}
                  >
                    <Plus size={14} /> Thêm Buổi
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {draftSessions.map((sess, idx) => (
                    <div
                      key={idx}
                      style={{
                        padding: '0.9rem',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        background: '#f8fafc',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                        <strong style={{ fontSize: '0.86rem', color: '#0d9488' }}>Buổi #{idx + 1}</strong>
                        {draftSessions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setDraftSessions((prev) => prev.filter((_, i) => i !== idx))}
                            style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '0.2rem' }}
                          >
                            <Trash2 size={13} /> Xóa
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-3" style={{ marginBottom: '0.6rem' }}>
                        <div>
                          <label className="form-label" style={{ fontSize: '0.74rem' }}>Dịch vụ tương ứng</label>
                          <select
                            className="form-input"
                            value={sess.serviceId}
                            onChange={(e) => handleDraftSessionServiceChange(idx, e.target.value)}
                          >
                            <option value="">-- Chọn dịch vụ --</option>
                            {services.map((srv) => (
                              <option key={srv.id} value={srv.id}>
                                {srv.name} ({formatCurrencyVND(srv.price)})
                              </option>
                            ))}
                          </select>
                        </div>
                        <div style={{ gridColumn: 'span 2' }}>
                          <label className="form-label" style={{ fontSize: '0.74rem' }}>Nội dung công việc buổi {idx + 1} *</label>
                          <input
                            className="form-input"
                            value={sess.title}
                            onChange={(e) =>
                              setDraftSessions((prev) =>
                                prev.map((it, i) => (i === idx ? { ...it, title: e.target.value } : it))
                              )
                            }
                            required
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-4 gap-3">
                        <div>
                          <label className="form-label" style={{ fontSize: '0.74rem' }}>Răng FDI</label>
                          <select
                            className="form-input"
                            value={sess.toothCode}
                            onChange={(e) =>
                              setDraftSessions((prev) =>
                                prev.map((it, i) => (i === idx ? { ...it, toothCode: e.target.value } : it))
                              )
                            }
                          >
                            <option value="">Toàn hàm</option>
                            {ALL_ADULT_TEETH.map((t) => (
                              <option key={t} value={t}>Răng {t}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="form-label" style={{ fontSize: '0.74rem' }}>Mặt răng</label>
                          <select
                            className="form-input"
                            value={sess.toothSurface}
                            onChange={(e) =>
                              setDraftSessions((prev) =>
                                prev.map((it, i) => (i === idx ? { ...it, toothSurface: e.target.value } : it))
                              )
                            }
                          >
                            <option value="">--</option>
                            {TOOTH_SURFACES.map((sf) => (
                              <option key={sf.code} value={sf.code}>{sf.code}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="form-label" style={{ fontSize: '0.74rem' }}>Ngày dự kiến</label>
                          <input
                            type="date"
                            className="form-input"
                            value={sess.scheduledDate}
                            onChange={(e) =>
                              setDraftSessions((prev) =>
                                prev.map((it, i) => (i === idx ? { ...it, scheduledDate: e.target.value } : it))
                              )
                            }
                          />
                        </div>
                        <div>
                          <label className="form-label" style={{ fontSize: '0.74rem' }}>Dự toán (VNĐ)</label>
                          <input
                            type="number"
                            min={0}
                            className="form-input"
                            value={sess.estimatedCost}
                            onChange={(e) =>
                              setDraftSessions((prev) =>
                                prev.map((it, i) => (i === idx ? { ...it, estimatedCost: Number(e.target.value) } : it))
                              )
                            }
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button type="button" onClick={() => setShowCreateModal(false)} className="btn btn-secondary">
                  Hủy
                </button>
                <button type="submit" disabled={saving} className="btn btn-primary">
                  <CheckCircle2 size={16} /> {saving ? 'Đang lưu...' : 'Lưu Phác Đồ Nhiều Buổi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal thêm buổi mới vào phác đồ có sẵn */}
      {addSessionPlanId && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1rem',
          }}
        >
          <div className="glass-panel" style={{ width: '100%', maxWidth: '540px', padding: '1.5rem', background: '#fff' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '1rem' }}>Thêm Buổi Điều Trị Bổ Sung</h3>
            <form onSubmit={handleAddSessionSubmit}>
              <div className="form-group">
                <label className="form-label">Dịch vụ</label>
                <select
                  className="form-input"
                  value={newSessionForm.serviceId}
                  onChange={(e) => {
                    const srv = services.find((s) => String(s.id) === e.target.value);
                    setNewSessionForm((p) => ({
                      ...p,
                      serviceId: e.target.value,
                      title: p.title || (srv ? srv.name : ''),
                      estimatedCost: srv ? Number(srv.price || 0) : p.estimatedCost,
                    }));
                  }}
                >
                  <option value="">-- Chọn dịch vụ (tùy chọn) --</option>
                  {services.map((srv) => (
                    <option key={srv.id} value={srv.id}>
                      {srv.name} ({formatCurrencyVND(srv.price)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Tên công việc buổi điều trị *</label>
                <input
                  className="form-input"
                  value={newSessionForm.title}
                  onChange={(e) => setNewSessionForm((p) => ({ ...p, title: e.target.value }))}
                  required
                />
              </div>
              <div className="grid grid-cols-3 gap-3" style={{ marginBottom: '1rem' }}>
                <div>
                  <label className="form-label" style={{ fontSize: '0.76rem' }}>Răng FDI</label>
                  <select
                    className="form-input"
                    value={newSessionForm.toothCode}
                    onChange={(e) => setNewSessionForm((p) => ({ ...p, toothCode: e.target.value }))}
                  >
                    <option value="">Toàn hàm</option>
                    {ALL_ADULT_TEETH.map((t) => (
                      <option key={t} value={t}>Răng {t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="form-label" style={{ fontSize: '0.76rem' }}>Ngày dự kiến</label>
                  <input
                    type="date"
                    className="form-input"
                    value={newSessionForm.scheduledDate}
                    onChange={(e) => setNewSessionForm((p) => ({ ...p, scheduledDate: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="form-label" style={{ fontSize: '0.76rem' }}>Chi phí (VNĐ)</label>
                  <input
                    type="number"
                    min={0}
                    className="form-input"
                    value={newSessionForm.estimatedCost}
                    onChange={(e) => setNewSessionForm((p) => ({ ...p, estimatedCost: Number(e.target.value) }))}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button type="button" onClick={() => setAddSessionPlanId(null)} className="btn btn-secondary">Hủy</button>
                <button type="submit" disabled={saving} className="btn btn-primary">Thêm Buổi</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal đặt lịch hẹn nhanh cho 1 buổi */}
      {scheduleTarget && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1rem',
          }}
        >
          <div className="glass-panel" style={{ width: '100%', maxWidth: '480px', padding: '1.5rem', background: '#fff' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '0.4rem' }}>
              Đặt Lịch Tái Khám — Buổi {scheduleTarget.session.session_number}
            </h3>
            <p style={{ fontSize: '0.84rem', color: '#64748b', marginBottom: '1rem' }}>
              {scheduleTarget.plan.patient_name} • {scheduleTarget.session.title}
            </p>

            <form onSubmit={handleScheduleSessionAppointment}>
              <div className="form-group">
                <label className="form-label">Chọn ngày hẹn *</label>
                <input
                  type="date"
                  className="form-input"
                  min={getLocalDateString()}
                  value={scheduleDate}
                  onChange={(e) => setScheduleDate(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Khung giờ trống của bác sĩ *</label>
                {loadingSlots ? (
                  <div style={{ fontSize: '0.84rem', color: '#64748b' }}>Đang kiểm tra giờ trống...</div>
                ) : scheduleSlots.length === 0 ? (
                  <div style={{ fontSize: '0.84rem', color: '#dc2626' }}>
                    Không còn khung giờ trống trong ngày này. Vui lòng chọn ngày khác.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', maxHeight: '180px', overflowY: 'auto' }}>
                    {scheduleSlots.map((slot) => (
                      <button
                        key={slot.startTime}
                        type="button"
                        onClick={() => setSelectedSlotTime(slot.startTime)}
                        style={{
                          padding: '0.4rem 0.7rem',
                          borderRadius: '6px',
                          border: selectedSlotTime === slot.startTime ? '2px solid #0d9488' : '1px solid #cbd5e1',
                          background: selectedSlotTime === slot.startTime ? '#0d9488' : '#fff',
                          color: selectedSlotTime === slot.startTime ? '#fff' : '#0f172a',
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {slot.startTime}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
                <button type="button" onClick={() => setScheduleTarget(null)} className="btn btn-secondary">Hủy</button>
                <button type="submit" disabled={saving || !selectedSlotTime} className="btn btn-primary">
                  <Calendar size={15} /> Xác Nhận Đặt Lịch
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Danh sách phác đồ */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        {loading ? (
          <div className="glass-panel" style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
            Đang tải danh sách phác đồ điều trị...
          </div>
        ) : filteredPlans.length === 0 ? (
          <div className="glass-panel" style={{ padding: '3.5rem 2rem', textAlign: 'center', color: '#64748b' }}>
            <HeartHandshake size={36} style={{ margin: '0 auto 1rem auto', color: '#94a3b8' }} />
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.5rem' }}>
              Chưa có phác đồ điều trị nào
            </h3>
            <p style={{ fontSize: '0.9rem' }}>
              Bác sĩ hãy bấm <strong>Lập Phác Đồ Mới Cho Bệnh Nhân</strong> để xây dựng lộ trình nhiều buổi.
            </p>
          </div>
        ) : (
          filteredPlans.map((plan) => {
            const stMeta = PLAN_STATUS_LABELS[plan.status] || PLAN_STATUS_LABELS.ACTIVE;
            return (
              <div key={plan.id} className="glass-panel" style={{ padding: '1.75rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '1rem' }}>
                  <div style={{ display: 'flex', gap: '0.9rem', alignItems: 'flex-start' }}>
                    <UserAvatar name={plan.patient_name} src={plan.patient_avatar_url} size={44} />
                    <div>
                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap', marginBottom: '0.25rem' }}>
                        <span className="badge badge-info">{plan.plan_code}</span>
                        <span className={`badge ${stMeta.badge}`}>{stMeta.label}</span>
                      </div>
                      <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>{plan.title}</h2>
                      <div style={{ fontSize: '0.85rem', color: '#64748b', marginTop: '0.25rem' }}>
                        Bệnh nhân: <strong style={{ color: '#0f172a' }}>{plan.patient_name}</strong> ({plan.patient_code})
                        {plan.diagnosis ? ` • Chẩn đoán: ${plan.diagnosis}` : ''}
                      </div>
                      <div style={{ fontSize: '0.84rem', color: '#0d9488', fontWeight: 700, marginTop: '0.2rem' }}>
                        Dự toán: {formatCurrencyVND(plan.total_estimated_cost)} (Đã xong: {formatCurrencyVND(plan.completedCost)})
                      </div>
                    </div>
                  </div>

                  <div style={{ textAlign: 'right', minWidth: '210px' }}>
                    <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.35rem' }}>
                      Tiến độ: {plan.completedSessions}/{plan.totalSessions} buổi ({plan.progressPercent}%)
                    </div>
                    <div style={{ width: '100%', height: '8px', background: '#e2e8f0', borderRadius: '999px', overflow: 'hidden', marginBottom: '0.6rem' }}>
                      <div style={{ width: `${plan.progressPercent}%`, height: '100%', background: '#0d9488', transition: 'width 0.25s ease' }} />
                    </div>
                    <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => setAddSessionPlanId(plan.id)}
                        className="btn btn-secondary"
                        style={{ padding: '0.3rem 0.65rem', fontSize: '0.76rem' }}
                      >
                        <Plus size={13} /> Thêm Buổi
                      </button>
                      {plan.status !== 'CANCELLED' && (
                        <button
                          type="button"
                          onClick={() => handlePlanStatusChange(plan.id, plan.status === 'ACTIVE' ? 'COMPLETED' : 'ACTIVE')}
                          className="btn btn-secondary"
                          style={{ padding: '0.3rem 0.65rem', fontSize: '0.76rem' }}
                        >
                          {plan.status === 'ACTIVE' ? 'Đánh dấu hoàn thành' : 'Mở lại điều trị'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Danh sách các buổi */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  {(plan.sessions || []).map((sess: any) => {
                    const isDone = sess.status === 'COMPLETED';
                    return (
                      <div
                        key={sess.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: '0.75rem',
                          padding: '0.85rem 1rem',
                          borderRadius: '8px',
                          background: isDone ? '#f0fdfa' : '#f8fafc',
                          border: isDone ? '1px solid #99f6e4' : '1px solid #e2e8f0',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: '240px' }}>
                          <span
                            style={{
                              width: '30px',
                              height: '30px',
                              borderRadius: '50%',
                              background: isDone ? '#0d9488' : '#e2e8f0',
                              color: isDone ? '#ffffff' : '#475569',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '0.82rem',
                              fontWeight: 800,
                              flexShrink: 0,
                            }}
                          >
                            {sess.session_number}
                          </span>
                          <div>
                            <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.92rem' }}>
                              {sess.title}
                              {sess.tooth_code && (
                                <span className="badge badge-info" style={{ marginLeft: '0.45rem', fontSize: '0.72rem' }}>
                                  Răng {sess.tooth_code}{sess.tooth_surface ? ` (${sess.tooth_surface})` : ''}
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.15rem' }}>
                              Chi phí: <strong>{formatCurrencyVND(sess.estimated_cost)}</strong>
                              {sess.scheduled_date ? ` • Ngày hẹn: ${String(sess.scheduled_date).slice(0, 10)}` : ' • Chưa chốt ngày'}
                              {sess.appointment_code ? ` • Mã lịch hẹn: ${sess.appointment_code}` : ''}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                          {!sess.appointment_id && sess.status !== 'COMPLETED' && sess.status !== 'SKIPPED' && (
                            <button
                              type="button"
                              onClick={() => {
                                setScheduleDate(
                                  sess.scheduled_date
                                    ? String(sess.scheduled_date).slice(0, 10)
                                    : getLocalDateString()
                                );
                                setScheduleTarget({ plan, session: sess });
                              }}
                              className="btn btn-secondary"
                              style={{ padding: '0.35rem 0.65rem', fontSize: '0.76rem' }}
                            >
                              <Calendar size={13} /> Đặt lịch hẹn
                            </button>
                          )}

                          <select
                            className="form-input"
                            style={{ width: 'auto', padding: '0.32rem 0.6rem', fontSize: '0.78rem', fontWeight: 600 }}
                            value={sess.status}
                            onChange={(e) => handleSessionStatusChange(plan.id, sess.id, e.target.value)}
                          >
                            {SESSION_STATUS_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
