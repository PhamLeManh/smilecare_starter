import React, { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  FileText,
  Save,
  CheckCircle2,
  Plus,
  Pill,
  Activity,
  Trash2,
  Search,
  HeartHandshake,
  AlertTriangle,
  Lock,
  Stethoscope,
  RefreshCw,
} from 'lucide-react';
import { apiRequest } from '../../services/api';
import { UserAvatar } from '../../components/UserAvatar';
import { addDaysLocal, getLocalDateString } from '../../utils/date';
import {
  ALL_ADULT_TEETH,
  TOOTH_SURFACES,
  formatCurrencyVND,
  getConditionMeta,
} from './clinicalConstants';

export const DentistEncountersPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialEncounterId = searchParams.get('encounterId');
  const initialPatientId = searchParams.get('patientId');
  const initialAppointmentId = searchParams.get('appointmentId');

  const [encounters, setEncounters] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [selectedEncounter, setSelectedEncounter] = useState<any | null>(null);
  const [patientTeeth, setPatientTeeth] = useState<any[]>([]);

  const [loadingList, setLoadingList] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'IN_PROGRESS' | 'COMPLETED'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modal tạo phiên khám mới
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({
    mode: initialAppointmentId ? 'APPOINTMENT' : 'PATIENT',
    appointmentId: initialAppointmentId || '',
    patientId: initialPatientId || '',
    chiefComplaint: '',
    bloodPressure: '',
    pulse: '',
    temperature: '',
    weight: '',
  });

  // Form nội dung phiên khám đang mở
  const [emrForm, setEmrForm] = useState({
    chiefComplaint: '',
    diagnosis: '',
    treatmentPlan: '',
    clinicalNotes: '',
    nextAppointmentNote: '',
    bloodPressure: '',
    pulse: '',
    temperature: '',
    weight: '',
  });

  // Form thêm thủ thuật
  const [treatmentForm, setTreatmentForm] = useState({
    serviceId: '',
    procedureName: '',
    toothCode: '',
    toothSurface: '',
    quantity: 1,
    unitPrice: 0,
    procedureNote: '',
  });

  // Form thêm đơn thuốc
  const [rxForm, setRxForm] = useState({
    medicationName: '',
    dosage: '',
    frequency: '',
    duration: '',
    instructions: '',
  });

  const showToast = (type: 'success' | 'error', text: string) => {
    setBanner({ type, text });
    setTimeout(() => setBanner(null), 4000);
  };

  const loadEncounterDetail = useCallback(async (encounterId: number) => {
    setLoadingDetail(true);
    try {
      const detail = await apiRequest<any>(`/encounters/${encounterId}`);
      setSelectedEncounter(detail);

      let vitals: any = {};
      if (detail.vital_signs_json) {
        vitals =
          typeof detail.vital_signs_json === 'string'
            ? JSON.parse(detail.vital_signs_json)
            : detail.vital_signs_json;
      }

      setEmrForm({
        chiefComplaint: detail.chief_complaint || '',
        diagnosis: detail.diagnosis || '',
        treatmentPlan: detail.treatment_plan || '',
        clinicalNotes: detail.clinical_notes || '',
        nextAppointmentNote: detail.next_appointment_note || '',
        bloodPressure: vitals.bloodPressure || '',
        pulse: vitals.pulse ? String(vitals.pulse) : '',
        temperature: vitals.temperature ? String(vitals.temperature) : '',
        weight: vitals.weight ? String(vitals.weight) : '',
      });

      if (detail.patient_id) {
        apiRequest<any>(`/odontograms/patient/${detail.patient_id}`)
          .then((odo) => setPatientTeeth(odo?.latestTeeth || []))
          .catch(() => setPatientTeeth([]));
      }
    } catch (err: any) {
      showToast('error', err.message || 'Không thể tải chi tiết bệnh án');
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  const fetchInitialData = useCallback(async () => {
    setLoadingList(true);
    const today = addDaysLocal(-7);
    const endDate = addDaysLocal(30);

    try {
      const [encRes, patRes, aptRes, srvRes] = await Promise.allSettled([
        apiRequest<any>('/encounters?limit=50'),
        apiRequest<any>('/patients?limit=100'),
        apiRequest<any>(`/appointments?startDate=${today}&endDate=${endDate}`),
        apiRequest<any>('/services'),
      ]);

      const encList =
        encRes.status === 'fulfilled'
          ? Array.isArray(encRes.value?.data)
            ? encRes.value.data
            : Array.isArray(encRes.value)
            ? encRes.value
            : []
          : [];
      setEncounters(encList);

      const patList =
        patRes.status === 'fulfilled'
          ? Array.isArray(patRes.value?.data)
            ? patRes.value.data
            : Array.isArray(patRes.value)
            ? patRes.value
            : []
          : [];
      setPatients(patList);

      const aptList =
        aptRes.status === 'fulfilled'
          ? Array.isArray(aptRes.value?.data)
            ? aptRes.value.data
            : Array.isArray(aptRes.value)
            ? aptRes.value
            : []
          : [];
      setAppointments(aptList.filter((a: any) => !['CANCELLED', 'NO_SHOW'].includes(a.status)));

      const srvList =
        srvRes.status === 'fulfilled'
          ? Array.isArray(srvRes.value?.services)
            ? srvRes.value.services
            : Array.isArray(srvRes.value?.data)
            ? srvRes.value.data
            : Array.isArray(srvRes.value)
            ? srvRes.value
            : []
          : [];
      setServices(srvList);

      if (initialEncounterId) {
        await loadEncounterDetail(parseInt(initialEncounterId, 10));
      } else if (initialAppointmentId) {
        const matched = encList.find(
          (e: any) => Number(e.appointment_id) === Number(initialAppointmentId)
        );
        if (matched) {
          await loadEncounterDetail(matched.id);
        } else {
          const apt = aptList.find((a: any) => Number(a.id) === Number(initialAppointmentId));
          setCreateForm((prev) => ({
            ...prev,
            mode: 'APPOINTMENT',
            appointmentId: initialAppointmentId,
            patientId: initialPatientId || (apt ? String(apt.patient_id) : ''),
            chiefComplaint: apt?.chief_complaint || apt?.notes || apt?.service_name || '',
          }));
          setShowCreateModal(true);
        }
      } else if (initialPatientId) {
        const matched = encList.find((e: any) => Number(e.patient_id) === Number(initialPatientId));
        if (matched) {
          await loadEncounterDetail(matched.id);
        } else {
          setCreateForm((prev) => ({ ...prev, mode: 'PATIENT', patientId: initialPatientId }));
          setShowCreateModal(true);
        }
      } else if (encList.length > 0 && !selectedEncounter) {
        await loadEncounterDetail(encList[0].id);
      }
    } finally {
      setLoadingList(false);
    }
  }, [initialAppointmentId, initialEncounterId, initialPatientId, loadEncounterDetail]);

  useEffect(() => {
    fetchInitialData();
  }, [fetchInitialData]);

  const handleSelectAppointmentInModal = (aptId: string) => {
    const apt = appointments.find((a) => String(a.id) === aptId);
    setCreateForm((prev) => ({
      ...prev,
      appointmentId: aptId,
      patientId: apt ? String(apt.patient_id) : prev.patientId,
      chiefComplaint: apt?.chief_complaint || apt?.booking_notes || apt?.service_name || prev.chiefComplaint,
    }));
  };

  const handleCreateEncounter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.patientId) {
      showToast('error', 'Vui lòng chọn bệnh nhân trước khi mở bệnh án');
      return;
    }
    setSaving(true);
    try {
      const vitalSigns =
        createForm.bloodPressure || createForm.pulse || createForm.temperature || createForm.weight
          ? {
              bloodPressure: createForm.bloodPressure || undefined,
              pulse: createForm.pulse ? Number(createForm.pulse) : undefined,
              temperature: createForm.temperature ? Number(createForm.temperature) : undefined,
              weight: createForm.weight ? Number(createForm.weight) : undefined,
            }
          : undefined;

      const created = await apiRequest<any>('/encounters', {
        method: 'POST',
        body: JSON.stringify({
          appointmentId:
            createForm.mode === 'APPOINTMENT' && createForm.appointmentId
              ? Number(createForm.appointmentId)
              : undefined,
          patientId: Number(createForm.patientId),
          chiefComplaint: createForm.chiefComplaint || undefined,
          vitalSigns,
        }),
      });

      setShowCreateModal(false);
      showToast('success', `Đã mở bệnh án #${created.id} cho ${created.patient_name}`);
      await fetchInitialData();
      await loadEncounterDetail(created.id);
    } catch (err: any) {
      showToast('error', err.message || 'Không thể mở bệnh án mới');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!selectedEncounter) return;
    setSaving(true);
    try {
      const updated = await apiRequest<any>(`/encounters/${selectedEncounter.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          chiefComplaint: emrForm.chiefComplaint,
          diagnosis: emrForm.diagnosis,
          treatmentPlan: emrForm.treatmentPlan,
          clinicalNotes: emrForm.clinicalNotes,
          nextAppointmentNote: emrForm.nextAppointmentNote,
          vitalSigns: {
            bloodPressure: emrForm.bloodPressure || undefined,
            pulse: emrForm.pulse ? Number(emrForm.pulse) : undefined,
            temperature: emrForm.temperature ? Number(emrForm.temperature) : undefined,
            weight: emrForm.weight ? Number(emrForm.weight) : undefined,
          },
        }),
      });
      setSelectedEncounter(updated);
      showToast('success', 'Đã lưu thông tin chẩn đoán & diễn tiến bệnh án');
      fetchInitialData();
    } catch (err: any) {
      showToast('error', err.message || 'Không thể lưu bệnh án');
    } finally {
      setSaving(false);
    }
  };

  const handleCompleteEncounter = async () => {
    if (!selectedEncounter) return;
    if (!emrForm.diagnosis.trim()) {
      showToast('error', 'Vui lòng nhập Chẩn đoán xác định trước khi kết thúc phiên khám');
      return;
    }

    setSaving(true);
    try {
      // Lưu trước sinh hiệu & lý do khám mới nhất
      await apiRequest(`/encounters/${selectedEncounter.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          chiefComplaint: emrForm.chiefComplaint,
          vitalSigns: {
            bloodPressure: emrForm.bloodPressure || undefined,
            pulse: emrForm.pulse ? Number(emrForm.pulse) : undefined,
            temperature: emrForm.temperature ? Number(emrForm.temperature) : undefined,
            weight: emrForm.weight ? Number(emrForm.weight) : undefined,
          },
        }),
      });

      const completed = await apiRequest<any>(`/encounters/${selectedEncounter.id}/complete`, {
        method: 'POST',
        body: JSON.stringify({
          diagnosis: emrForm.diagnosis,
          treatmentPlan: emrForm.treatmentPlan,
          clinicalNotes: emrForm.clinicalNotes,
          nextAppointmentNote: emrForm.nextAppointmentNote,
          completePendingTreatments: true,
        }),
      });
      setSelectedEncounter(completed);
      const emailMsg = completed?.invoiceEmailNotification?.message;
      const invCode = completed?.invoice?.invoice_number;
      showToast(
        'success',
        invCode
          ? `Đã ký điện tử bệnh án & tạo hóa đơn ${invCode}! ${emailMsg || ''}`
          : 'Đã ký điện tử & hoàn tất bệnh án thành công!'
      );
      fetchInitialData();
    } catch (err: any) {
      showToast('error', err.message || 'Không thể hoàn tất bệnh án');
    } finally {
      setSaving(false);
    }
  };

  const handleServicePick = (serviceIdStr: string) => {
    const srv = services.find((s) => String(s.id) === serviceIdStr);
    setTreatmentForm((prev) => ({
      ...prev,
      serviceId: serviceIdStr,
      procedureName: srv ? srv.name : prev.procedureName,
      unitPrice: srv ? Number(srv.price || 0) : prev.unitPrice,
    }));
  };

  const handleAddTreatment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEncounter) return;
    if (!treatmentForm.procedureName.trim()) {
      showToast('error', 'Vui lòng nhập tên thủ thuật');
      return;
    }
    try {
      await apiRequest(`/encounters/${selectedEncounter.id}/treatments`, {
        method: 'POST',
        body: JSON.stringify({
          serviceId: treatmentForm.serviceId ? Number(treatmentForm.serviceId) : undefined,
          procedureName: treatmentForm.procedureName,
          toothCode: treatmentForm.toothCode || undefined,
          toothSurface: treatmentForm.toothSurface || undefined,
          quantity: Number(treatmentForm.quantity || 1),
          unitPrice: Number(treatmentForm.unitPrice || 0),
          procedureNote: treatmentForm.procedureNote || undefined,
          status: 'COMPLETED',
        }),
      });
      setTreatmentForm({
        serviceId: '',
        procedureName: '',
        toothCode: '',
        toothSurface: '',
        quantity: 1,
        unitPrice: 0,
        procedureNote: '',
      });
      await loadEncounterDetail(selectedEncounter.id);
      showToast('success', 'Đã thêm thủ thuật vào bệnh án');
    } catch (err: any) {
      showToast('error', err.message || 'Không thể thêm thủ thuật');
    }
  };

  const handleDeleteTreatment = async (treatmentId: number) => {
    if (!selectedEncounter) return;
    try {
      await apiRequest(`/encounters/${selectedEncounter.id}/treatments/${treatmentId}`, {
        method: 'DELETE',
      });
      await loadEncounterDetail(selectedEncounter.id);
    } catch (err: any) {
      showToast('error', err.message || 'Không thể xóa thủ thuật');
    }
  };

  const handleAddPrescription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEncounter) return;
    if (!rxForm.medicationName.trim() || !rxForm.dosage.trim() || !rxForm.frequency.trim() || !rxForm.duration.trim()) {
      showToast('error', 'Vui lòng điền đủ tên thuốc, liều lượng, tần suất và số ngày');
      return;
    }
    try {
      await apiRequest(`/encounters/${selectedEncounter.id}/prescriptions`, {
        method: 'POST',
        body: JSON.stringify(rxForm),
      });
      setRxForm({ medicationName: '', dosage: '', frequency: '', duration: '', instructions: '' });
      await loadEncounterDetail(selectedEncounter.id);
      showToast('success', 'Đã thêm thuốc vào đơn');
    } catch (err: any) {
      showToast('error', err.message || 'Không thể kê đơn thuốc');
    }
  };

  const handleDeletePrescription = async (prescriptionId: number) => {
    if (!selectedEncounter) return;
    try {
      await apiRequest(`/encounters/${selectedEncounter.id}/prescriptions/${prescriptionId}`, {
        method: 'DELETE',
      });
      await loadEncounterDetail(selectedEncounter.id);
    } catch (err: any) {
      showToast('error', err.message || 'Không thể xóa thuốc');
    }
  };

  const filteredEncounters = encounters.filter((enc) => {
    if (statusFilter !== 'ALL' && enc.status !== statusFilter) return false;
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      String(enc.patient_name || '').toLowerCase().includes(q) ||
      String(enc.patient_code || '').toLowerCase().includes(q) ||
      String(enc.diagnosis || '').toLowerCase().includes(q)
    );
  });

  const isLocked = selectedEncounter?.status === 'COMPLETED';
  const abnormalTeeth = patientTeeth.filter((t) => t.condition_code && t.condition_code !== 'HEALTHY');
  const encounterTreatmentsTotal = (selectedEncounter?.treatments || [])
    .filter((t: any) => t.status !== 'CANCELLED')
    .reduce((sum: number, t: any) => sum + Number(t.total_amount || 0), 0);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>
            Hồ Sơ Bệnh Án &amp; Chẩn Đoán Lâm Sàng (EMR)
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
            Ghi nhận sinh hiệu, chẩn đoán xác định, thủ thuật theo răng FDI và kê đơn thuốc thực tế
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button type="button" onClick={fetchInitialData} className="btn btn-secondary">
            <RefreshCw size={16} /> Làm mới
          </button>
          <button
            type="button"
            onClick={() => {
              setCreateForm({
                mode: 'APPOINTMENT',
                appointmentId: '',
                patientId: '',
                chiefComplaint: '',
                bloodPressure: '',
                pulse: '',
                temperature: '',
                weight: '',
              });
              setShowCreateModal(true);
            }}
            className="btn btn-primary"
          >
            <Plus size={16} /> Mở Bệnh Án Mới
          </button>
        </div>
      </div>

      {banner && (
        <div
          style={{
            padding: '0.85rem 1rem',
            background: banner.type === 'success' ? '#ecfdf5' : '#fef2f2',
            color: banner.type === 'success' ? '#065f46' : '#991b1b',
            border: `1px solid ${banner.type === 'success' ? '#a7f3d0' : '#fecaca'}`,
            borderRadius: '8px',
            marginBottom: '1.25rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontWeight: 600,
          }}
        >
          <CheckCircle2 size={18} /> {banner.text}
        </div>
      )}

      {/* Modal mở bệnh án mới */}
      {showCreateModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1rem',
          }}
        >
          <div className="glass-panel" style={{ width: '100%', maxWidth: '560px', padding: '1.75rem', background: '#fff' }}>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '1rem', color: '#0f172a' }}>
              Khởi Tạo Phiên Khám / Bệnh Án Mới
            </h2>

            <form onSubmit={handleCreateEncounter}>
              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
                <button
                  type="button"
                  onClick={() => setCreateForm((p) => ({ ...p, mode: 'APPOINTMENT' }))}
                  className="btn"
                  style={{
                    flex: 1,
                    background: createForm.mode === 'APPOINTMENT' ? '#0d9488' : '#f1f5f9',
                    color: createForm.mode === 'APPOINTMENT' ? '#fff' : '#475569',
                  }}
                >
                  Theo Lịch Hẹn ({appointments.filter((a) => a.status !== 'COMPLETED').length})
                </button>
                <button
                  type="button"
                  onClick={() => setCreateForm((p) => ({ ...p, mode: 'PATIENT', appointmentId: '' }))}
                  className="btn"
                  style={{
                    flex: 1,
                    background: createForm.mode === 'PATIENT' ? '#0d9488' : '#f1f5f9',
                    color: createForm.mode === 'PATIENT' ? '#fff' : '#475569',
                  }}
                >
                  Khám Trực Tiếp / Tái Khám
                </button>
              </div>

              {createForm.mode === 'APPOINTMENT' && (
                <div className="form-group">
                  <label className="form-label">Chọn lịch hẹn bệnh nhân *</label>
                  <select
                    className="form-input"
                    value={createForm.appointmentId}
                    onChange={(e) => handleSelectAppointmentInModal(e.target.value)}
                    required
                  >
                    <option value="">-- Chọn lịch hẹn --</option>
                    {appointments
                      .filter((a) => a.status !== 'COMPLETED')
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {String(a.appointment_date).slice(0, 10)} {String(a.start_time).slice(0, 5)} — {a.patient_name} ({a.patient_code}) • {a.service_name}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Bệnh nhân *</label>
                <select
                  className="form-input"
                  value={createForm.patientId}
                  onChange={(e) => setCreateForm((p) => ({ ...p, patientId: e.target.value }))}
                  disabled={createForm.mode === 'APPOINTMENT' && Boolean(createForm.appointmentId)}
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
                <label className="form-label">Lý do khám / Triệu chứng ban đầu</label>
                <textarea
                  className="form-textarea"
                  rows={2}
                  placeholder="VD: Đau nhức răng hàm dưới bên trái khi ăn đồ lạnh..."
                  value={createForm.chiefComplaint}
                  onChange={(e) => setCreateForm((p) => ({ ...p, chiefComplaint: e.target.value }))}
                />
              </div>

              <div className="grid grid-cols-4 gap-3" style={{ marginBottom: '1.25rem' }}>
                <div>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Huyết áp</label>
                  <input
                    className="form-input"
                    placeholder="120/80"
                    value={createForm.bloodPressure}
                    onChange={(e) => setCreateForm((p) => ({ ...p, bloodPressure: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Mạch (l/p)</label>
                  <input
                    type="number"
                    className="form-input"
                    placeholder="75"
                    value={createForm.pulse}
                    onChange={(e) => setCreateForm((p) => ({ ...p, pulse: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Nhiệt độ (°C)</label>
                  <input
                    type="number"
                    step="0.1"
                    className="form-input"
                    placeholder="36.8"
                    value={createForm.temperature}
                    onChange={(e) => setCreateForm((p) => ({ ...p, temperature: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Cân nặng (kg)</label>
                  <input
                    type="number"
                    step="0.5"
                    className="form-input"
                    placeholder="60"
                    value={createForm.weight}
                    onChange={(e) => setCreateForm((p) => ({ ...p, weight: e.target.value }))}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button type="button" onClick={() => setShowCreateModal(false)} className="btn btn-secondary">
                  Hủy
                </button>
                <button type="submit" disabled={saving} className="btn btn-primary">
                  <Stethoscope size={16} /> {saving ? 'Đang tạo...' : 'Bắt Đầu Khám'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bố cục 2 cột: Danh sách bệnh án (trái) + Chi tiết EMR (phải) */}
      <div className="split-sidebar-grid">
        {/* Cột trái: Danh sách bệnh án */}
        <div className="glass-panel" style={{ padding: '1.25rem' }}>
          <div style={{ position: 'relative', marginBottom: '0.75rem' }}>
            <Search size={15} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
            <input
              type="text"
              className="form-input"
              placeholder="Tìm tên, mã BN, chẩn đoán..."
              style={{ paddingLeft: '2.2rem', fontSize: '0.85rem' }}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: '0.35rem', marginBottom: '1rem' }}>
            {[
              { id: 'ALL', label: 'Tất cả' },
              { id: 'IN_PROGRESS', label: 'Đang khám' },
              { id: 'COMPLETED', label: 'Đã xong' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id as any)}
                style={{
                  flex: 1,
                  padding: '0.35rem 0.5rem',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  borderRadius: '6px',
                  border: 'none',
                  cursor: 'pointer',
                  background: statusFilter === tab.id ? '#0d9488' : '#f1f5f9',
                  color: statusFilter === tab.id ? '#fff' : '#475569',
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', maxHeight: '680px', overflowY: 'auto' }}>
            {loadingList ? (
              <div style={{ textAlign: 'center', padding: '2rem', color: '#64748b', fontSize: '0.85rem' }}>
                Đang tải danh sách...
              </div>
            ) : filteredEncounters.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2rem 1rem', color: '#64748b', fontSize: '0.85rem' }}>
                Chưa có bệnh án nào phù hợp. Bấm <strong>Mở Bệnh Án Mới</strong> để bắt đầu.
              </div>
            ) : (
              filteredEncounters.map((enc) => {
                const isActive = Number(selectedEncounter?.id) === Number(enc.id);
                return (
                  <button
                    key={enc.id}
                    type="button"
                    onClick={() => loadEncounterDetail(enc.id)}
                    style={{
                      textAlign: 'left',
                      padding: '0.85rem',
                      borderRadius: '8px',
                      border: isActive ? '2px solid #0d9488' : '1px solid #e2e8f0',
                      background: isActive ? '#f0fdfa' : '#ffffff',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b' }}>
                        #{enc.id} • {String(enc.started_at || '').slice(0, 10)}
                      </span>
                      <span className={enc.status === 'COMPLETED' ? 'badge badge-success' : 'badge badge-warning'} style={{ fontSize: '0.7rem' }}>
                        {enc.status === 'COMPLETED' ? 'Hoàn tất' : 'Đang khám'}
                      </span>
                    </div>
                    <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.9rem' }}>
                      {enc.patient_name} <span style={{ fontWeight: 500, color: '#64748b', fontSize: '0.78rem' }}>({enc.patient_code})</span>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#475569', marginTop: '0.25rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {enc.diagnosis || enc.chief_complaint || 'Chưa ghi chẩn đoán'}
                    </div>
                    <div style={{ fontSize: '0.73rem', color: '#0d9488', marginTop: '0.3rem', fontWeight: 600 }}>
                      {enc.treatment_count || 0} thủ thuật • {enc.prescription_count || 0} thuốc
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Cột phải: Chi tiết Bệnh Án */}
        <div>
          {!selectedEncounter ? (
            <div className="glass-panel" style={{ padding: '4rem 2rem', textAlign: 'center', color: '#64748b' }}>
              <FileText size={40} style={{ margin: '0 auto 1rem auto', color: '#94a3b8' }} />
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.5rem' }}>
                Chọn một bệnh án hoặc mở phiên khám mới
              </h3>
              <p style={{ fontSize: '0.9rem' }}>
                Toàn bộ dữ liệu chẩn đoán, răng FDI, thủ thuật và đơn thuốc sẽ được lưu đồng bộ vào cơ sở dữ liệu.
              </p>
            </div>
          ) : loadingDetail ? (
            <div className="glass-panel" style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
              Đang tải chi tiết bệnh án...
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {/* Header thông tin bệnh nhân & lối tắt */}
              <div className="glass-panel" style={{ padding: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
                    <UserAvatar name={selectedEncounter.patient_name} src={selectedEncounter.patient_avatar_url} size={48} />
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                          {selectedEncounter.patient_name}
                        </h2>
                        <span className="badge badge-info">{selectedEncounter.patient_code}</span>
                        {isLocked ? (
                          <span className="badge badge-success" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                            <Lock size={12} /> Đã ký &amp; hoàn tất
                          </span>
                        ) : (
                          <span className="badge badge-warning">Đang khám lâm sàng</span>
                        )}
                      </div>
                      <div style={{ fontSize: '0.83rem', color: '#64748b', marginTop: '0.25rem' }}>
                        SĐT: {selectedEncounter.patient_phone || '—'} • Nhóm máu: {selectedEncounter.blood_type || 'Chưa rõ'} • Bác sĩ: <strong>{selectedEncounter.dentist_name}</strong>
                      </div>
                      {(selectedEncounter.allergies || selectedEncounter.chronic_conditions) && (
                        <div style={{ marginTop: '0.4rem', fontSize: '0.8rem', color: '#b91c1c', display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 600 }}>
                          <AlertTriangle size={14} />
                          Cảnh báo y khoa: {[selectedEncounter.allergies && `Dị ứng: ${selectedEncounter.allergies}`, selectedEncounter.chronic_conditions && `Bệnh nền: ${selectedEncounter.chronic_conditions}`].filter(Boolean).join(' | ')}
                        </div>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <Link
                      to={`/dentist/odontogram?patientId=${selectedEncounter.patient_id}&encounterId=${selectedEncounter.id}`}
                      className="btn btn-secondary"
                      style={{ fontSize: '0.82rem' }}
                    >
                      <Activity size={15} /> Sơ Đồ Răng FDI ({abnormalTeeth.length} răng bệnh lý)
                    </Link>
                    <Link
                      to={`/dentist/treatment-plans?patientId=${selectedEncounter.patient_id}&encounterId=${selectedEncounter.id}`}
                      className="btn btn-secondary"
                      style={{ fontSize: '0.82rem' }}
                    >
                      <HeartHandshake size={15} /> Lập Phác Đồ Nhiều Buổi
                    </Link>
                    <Link
                      to={`/booking?patientId=${selectedEncounter.patient_id}`}
                      className="btn btn-secondary"
                      style={{ fontSize: '0.82rem' }}
                    >
                      Hẹn Tái Khám (Gửi Gmail)
                    </Link>
                  </div>
                </div>

                {abnormalTeeth.length > 0 && (
                  <div style={{ marginTop: '1rem', paddingTop: '0.85rem', borderTop: '1px solid #e2e8f0', display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#475569', marginRight: '0.25rem' }}>
                      Tình trạng răng FDI hiện tại:
                    </span>
                    {abnormalTeeth.map((t) => {
                      const meta = getConditionMeta(t.condition_code);
                      return (
                        <span
                          key={t.tooth_number}
                          style={{
                            fontSize: '0.74rem',
                            fontWeight: 700,
                            padding: '0.2rem 0.55rem',
                            borderRadius: '999px',
                            background: meta.bgSoft,
                            color: meta.textColor,
                            border: '1px solid #cbd5e1',
                          }}
                        >
                          R{t.tooth_number}{t.tooth_surface ? ` (${t.tooth_surface})` : ''}: {meta.shortLabel}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Khối Chẩn đoán & Lâm sàng */}
              <div className="glass-panel" style={{ padding: '1.5rem' }}>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', marginBottom: '1rem' }}>
                  1. Khám Lâm Sàng &amp; Chẩn Đoán Xác Định
                </h3>

                <div className="grid grid-cols-4 gap-3" style={{ marginBottom: '1rem' }}>
                  <div>
                    <label className="form-label" style={{ fontSize: '0.78rem' }}>Huyết áp (mmHg)</label>
                    <input
                      className="form-input"
                      disabled={isLocked}
                      value={emrForm.bloodPressure}
                      onChange={(e) => setEmrForm((p) => ({ ...p, bloodPressure: e.target.value }))}
                      placeholder="120/80"
                    />
                  </div>
                  <div>
                    <label className="form-label" style={{ fontSize: '0.78rem' }}>Mạch (lần/phút)</label>
                    <input
                      type="number"
                      className="form-input"
                      disabled={isLocked}
                      value={emrForm.pulse}
                      onChange={(e) => setEmrForm((p) => ({ ...p, pulse: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="form-label" style={{ fontSize: '0.78rem' }}>Nhiệt độ (°C)</label>
                    <input
                      type="number"
                      step="0.1"
                      className="form-input"
                      disabled={isLocked}
                      value={emrForm.temperature}
                      onChange={(e) => setEmrForm((p) => ({ ...p, temperature: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="form-label" style={{ fontSize: '0.78rem' }}>Cân nặng (kg)</label>
                    <input
                      type="number"
                      step="0.5"
                      className="form-input"
                      disabled={isLocked}
                      value={emrForm.weight}
                      onChange={(e) => setEmrForm((p) => ({ ...p, weight: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Lý do đến khám / Triệu chứng cơ năng</label>
                  <textarea
                    className="form-textarea"
                    rows={2}
                    disabled={isLocked}
                    value={emrForm.chiefComplaint}
                    onChange={(e) => setEmrForm((p) => ({ ...p, chiefComplaint: e.target.value }))}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Chẩn đoán xác định của Bác sĩ (Diagnosis) *</label>
                  <input
                    type="text"
                    className="form-input"
                    disabled={isLocked}
                    placeholder="VD: Viêm tủy cấp răng 36 mặt nhai; Sâu ngà răng 16"
                    value={emrForm.diagnosis}
                    onChange={(e) => setEmrForm((p) => ({ ...p, diagnosis: e.target.value }))}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="form-group">
                    <label className="form-label">Diễn tiến khám &amp; Ghi chú lâm sàng</label>
                    <textarea
                      className="form-textarea"
                      rows={3}
                      disabled={isLocked}
                      placeholder="Ghi nhận tình trạng mô mềm, phim X-quang, vật liệu đã dùng..."
                      value={emrForm.clinicalNotes}
                      onChange={(e) => setEmrForm((p) => ({ ...p, clinicalNotes: e.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Định hướng điều trị &amp; Dặn dò tái khám</label>
                    <textarea
                      className="form-textarea"
                      rows={3}
                      disabled={isLocked}
                      placeholder="VD: Điều trị tủy 2 buổi, tái khám sau 7 ngày để trám kết thúc"
                      value={emrForm.treatmentPlan}
                      onChange={(e) => setEmrForm((p) => ({ ...p, treatmentPlan: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="form-group" style={{ marginBottom: isLocked ? 0 : '1rem' }}>
                  <label className="form-label">Lịch dặn tái khám</label>
                  <input
                    type="text"
                    className="form-input"
                    disabled={isLocked}
                    placeholder="VD: Tái khám sau 1 tuần để cắt chỉ / kiểm tra khớp cắn"
                    value={emrForm.nextAppointmentNote}
                    onChange={(e) => setEmrForm((p) => ({ ...p, nextAppointmentNote: e.target.value }))}
                  />
                </div>

                {!isLocked ? (
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                    <button type="button" onClick={handleSaveDraft} disabled={saving} className="btn btn-secondary">
                      <Save size={15} /> Lưu Nháp Chẩn Đoán
                    </button>
                    <button type="button" onClick={handleCompleteEncounter} disabled={saving} className="btn btn-primary">
                      <CheckCircle2 size={15} /> Kết Thúc &amp; Xuất Hóa Đơn QR
                    </button>
                  </div>
                ) : selectedEncounter.invoice ? (
                  <div style={{ marginTop: '1rem', padding: '1rem', borderRadius: '10px', background: '#f0fdfa', border: '1px solid #99f6e4', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <div>
                      <div style={{ fontWeight: 800, color: '#0f766e', fontSize: '0.92rem' }}>
                        Hóa đơn đã lập: {selectedEncounter.invoice.invoice_number} ({formatCurrencyVND(selectedEncounter.invoice.total_amount)})
                      </div>
                      <div style={{ fontSize: '0.8rem', color: '#475569' }}>
                        Trạng thái: {selectedEncounter.invoice.status === 'PAID' ? 'Đã thanh toán' : 'Chờ bệnh nhân thanh toán (kèm VietQR trong Hồ sơ & Gmail)'}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ fontSize: '0.8rem' }}
                      onClick={async () => {
                        try {
                          const res = await apiRequest<any>(`/invoices/${selectedEncounter.invoice.id}/send-email`, { method: 'POST' });
                          showToast(res?.sent ? 'success' : 'error', res?.message || 'Đã gửi email hóa đơn');
                        } catch (err: any) {
                          showToast('error', err.message || 'Không thể gửi email hóa đơn');
                        }
                      }}
                    >
                      Gửi Lại Hóa Đơn QR Về Gmail
                    </button>
                  </div>
                ) : null}
              </div>

              {/* Khối Thủ thuật điều trị */}
              <div className="glass-panel" style={{ padding: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                    2. Thủ Thuật Thực Hiện Trong Buổi Khám
                  </h3>
                  <span style={{ fontWeight: 800, color: '#0d9488' }}>
                    Tổng: {formatCurrencyVND(encounterTreatmentsTotal)}
                  </span>
                </div>

                {!isLocked && (
                  <form onSubmit={handleAddTreatment} style={{ background: '#f8fafc', padding: '1rem', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '1rem' }}>
                    <div className="grid grid-cols-3 gap-3" style={{ marginBottom: '0.75rem' }}>
                      <div>
                        <label className="form-label" style={{ fontSize: '0.76rem' }}>Chọn dịch vụ (tùy chọn)</label>
                        <select
                          className="form-input"
                          value={treatmentForm.serviceId}
                          onChange={(e) => handleServicePick(e.target.value)}
                        >
                          <option value="">-- Chọn từ bảng giá --</option>
                          {services.map((srv) => (
                            <option key={srv.id} value={srv.id}>
                              {srv.name} ({formatCurrencyVND(srv.price)})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="form-label" style={{ fontSize: '0.76rem' }}>Tên thủ thuật *</label>
                        <input
                          className="form-input"
                          value={treatmentForm.procedureName}
                          onChange={(e) => setTreatmentForm((p) => ({ ...p, procedureName: e.target.value }))}
                          placeholder="VD: Trám Composite răng 36"
                          required
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="form-label" style={{ fontSize: '0.76rem' }}>Răng FDI</label>
                          <select
                            className="form-input"
                            value={treatmentForm.toothCode}
                            onChange={(e) => setTreatmentForm((p) => ({ ...p, toothCode: e.target.value }))}
                          >
                            <option value="">Toàn hàm</option>
                            {ALL_ADULT_TEETH.map((t) => (
                              <option key={t} value={t}>Răng {t}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="form-label" style={{ fontSize: '0.76rem' }}>Mặt răng</label>
                          <select
                            className="form-input"
                            value={treatmentForm.toothSurface}
                            onChange={(e) => setTreatmentForm((p) => ({ ...p, toothSurface: e.target.value }))}
                          >
                            <option value="">--</option>
                            {TOOTH_SURFACES.map((sf) => (
                              <option key={sf.code} value={sf.code}>{sf.code}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-3" style={{ alignItems: 'end' }}>
                      <div>
                        <label className="form-label" style={{ fontSize: '0.76rem' }}>Số lượng</label>
                        <input
                          type="number"
                          min={1}
                          className="form-input"
                          value={treatmentForm.quantity}
                          onChange={(e) => setTreatmentForm((p) => ({ ...p, quantity: Number(e.target.value) }))}
                        />
                      </div>
                      <div>
                        <label className="form-label" style={{ fontSize: '0.76rem' }}>Đơn giá (VNĐ)</label>
                        <input
                          type="number"
                          min={0}
                          className="form-input"
                          value={treatmentForm.unitPrice}
                          onChange={(e) => setTreatmentForm((p) => ({ ...p, unitPrice: Number(e.target.value) }))}
                        />
                      </div>
                      <div>
                        <label className="form-label" style={{ fontSize: '0.76rem' }}>Ghi chú thủ thuật</label>
                        <input
                          className="form-input"
                          placeholder="Vật liệu, tê tại chỗ..."
                          value={treatmentForm.procedureNote}
                          onChange={(e) => setTreatmentForm((p) => ({ ...p, procedureNote: e.target.value }))}
                        />
                      </div>
                      <button type="submit" className="btn btn-primary">
                        <Plus size={15} /> Thêm Thủ Thuật
                      </button>
                    </div>
                  </form>
                )}

                {(selectedEncounter.treatments || []).length === 0 ? (
                  <p style={{ color: '#64748b', fontSize: '0.88rem' }}>Chưa có thủ thuật nào được ghi nhận.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {selectedEncounter.treatments.map((t: any) => (
                      <div
                        key={t.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '0.75rem 1rem',
                          borderRadius: '8px',
                          border: '1px solid #e2e8f0',
                          background: '#ffffff',
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.9rem' }}>
                            {t.procedure_name}
                            {t.tooth_code && (
                              <span className="badge badge-info" style={{ marginLeft: '0.5rem', fontSize: '0.72rem' }}>
                                Răng {t.tooth_code}{t.tooth_surface ? ` (${t.tooth_surface})` : ''}
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                            SL: {t.quantity} × {formatCurrencyVND(t.unit_price)}
                            {t.procedure_note ? ` • ${t.procedure_note}` : ''}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <strong style={{ color: '#0d9488' }}>{formatCurrencyVND(t.total_amount)}</strong>
                          {!isLocked && (
                            <button
                              type="button"
                              onClick={() => handleDeleteTreatment(t.id)}
                              className="btn btn-secondary"
                              style={{ padding: '0.35rem 0.55rem', color: '#dc2626' }}
                              title="Xóa thủ thuật"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Khối Đơn thuốc */}
              <div className="glass-panel" style={{ padding: '1.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                  <Pill size={18} color="#0d9488" />
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                    3. Đơn Thuốc Kê Cho Bệnh Nhân
                  </h3>
                </div>

                {!isLocked && (
                  <form onSubmit={handleAddPrescription} style={{ background: '#f8fafc', padding: '1rem', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '1rem' }}>
                    <div className="grid grid-cols-4 gap-3" style={{ marginBottom: '0.75rem' }}>
                      <div>
                        <label className="form-label" style={{ fontSize: '0.76rem' }}>Tên thuốc *</label>
                        <input
                          className="form-input"
                          placeholder="VD: Augmentin"
                          value={rxForm.medicationName}
                          onChange={(e) => setRxForm((p) => ({ ...p, medicationName: e.target.value }))}
                          required
                        />
                      </div>
                      <div>
                        <label className="form-label" style={{ fontSize: '0.76rem' }}>Hàm lượng / Liều *</label>
                        <input
                          className="form-input"
                          placeholder="VD: 625mg"
                          value={rxForm.dosage}
                          onChange={(e) => setRxForm((p) => ({ ...p, dosage: e.target.value }))}
                          required
                        />
                      </div>
                      <div>
                        <label className="form-label" style={{ fontSize: '0.76rem' }}>Cách dùng *</label>
                        <input
                          className="form-input"
                          placeholder="VD: Sáng 1v, Chiều 1v sau ăn"
                          value={rxForm.frequency}
                          onChange={(e) => setRxForm((p) => ({ ...p, frequency: e.target.value }))}
                          required
                        />
                      </div>
                      <div>
                        <label className="form-label" style={{ fontSize: '0.76rem' }}>Thời gian *</label>
                        <input
                          className="form-input"
                          placeholder="VD: 5 ngày"
                          value={rxForm.duration}
                          onChange={(e) => setRxForm((p) => ({ ...p, duration: e.target.value }))}
                          required
                        />
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                      <input
                        className="form-input"
                        placeholder="Lưu ý thêm (VD: Không dùng khi dị ứng Penicillin)"
                        value={rxForm.instructions}
                        onChange={(e) => setRxForm((p) => ({ ...p, instructions: e.target.value }))}
                      />
                      <button type="submit" className="btn btn-primary" style={{ whiteSpace: 'nowrap' }}>
                        <Plus size={15} /> Thêm Thuốc
                      </button>
                    </div>
                  </form>
                )}

                {(selectedEncounter.prescriptions || []).length === 0 ? (
                  <p style={{ color: '#64748b', fontSize: '0.88rem' }}>Chưa kê đơn thuốc trong phiên khám này.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {selectedEncounter.prescriptions.map((rx: any, idx: number) => (
                      <div
                        key={rx.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '0.75rem 1rem',
                          borderRadius: '8px',
                          border: '1px solid #e2e8f0',
                          background: '#ffffff',
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.9rem' }}>
                            {idx + 1}. {rx.medication_name} ({rx.dosage})
                          </div>
                          <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                            {rx.frequency} • Thời gian: {rx.duration}
                            {rx.instructions ? ` • Lưu ý: ${rx.instructions}` : ''}
                          </div>
                        </div>
                        {!isLocked && (
                          <button
                            type="button"
                            onClick={() => handleDeletePrescription(rx.id)}
                            className="btn btn-secondary"
                            style={{ padding: '0.35rem 0.55rem', color: '#dc2626' }}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
