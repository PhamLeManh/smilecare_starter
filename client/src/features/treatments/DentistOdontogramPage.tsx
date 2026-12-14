import React, { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Activity,
  CheckCircle2,
  Save,
  RotateCcw,
  AlertCircle,
  HeartHandshake,
  ArrowLeft,
  User,
} from 'lucide-react';
import { apiRequest } from '../../services/api';
import {
  FDI_ADULT_UPPER_RIGHT,
  FDI_ADULT_UPPER_LEFT,
  FDI_ADULT_LOWER_RIGHT,
  FDI_ADULT_LOWER_LEFT,
  FDI_PEDIATRIC_UPPER_RIGHT,
  FDI_PEDIATRIC_UPPER_LEFT,
  FDI_PEDIATRIC_LOWER_RIGHT,
  FDI_PEDIATRIC_LOWER_LEFT,
  TOOTH_CONDITIONS,
  TOOTH_SURFACES,
  ToothConditionCode,
  getConditionMeta,
} from './clinicalConstants';

interface ToothStatus {
  number: number;
  condition: ToothConditionCode;
  surface: string;
  note: string;
  dirty?: boolean;
}

export const DentistOdontogramPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const paramPatientId = searchParams.get('patientId');
  const paramEncounterId = searchParams.get('encounterId');

  const [patients, setPatients] = useState<any[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<string>(paramPatientId || '');
  const [dentitionMode, setDentitionMode] = useState<'ADULT' | 'PEDIATRIC'>('ADULT');
  const [selectedTooth, setSelectedTooth] = useState<number | null>(36);
  const [toothData, setToothData] = useState<Record<number, ToothStatus>>({});
  const [history, setHistory] = useState<any[]>([]);
  const [loadingChart, setLoadingChart] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  };

  useEffect(() => {
    apiRequest<any>('/patients?limit=100')
      .then((res) => {
        const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        setPatients(list);
        if (!paramPatientId && list.length > 0) {
          setSelectedPatientId((prev) => prev || String(list[0].id));
        }
      })
      .catch(() => setPatients([]));
  }, [paramPatientId]);

  const loadOdontogram = useCallback(async (patientId: string) => {
    if (!patientId) return;
    setLoadingChart(true);
    try {
      const url = paramEncounterId
        ? `/odontograms/patient/${patientId}?encounterId=${paramEncounterId}`
        : `/odontograms/patient/${patientId}`;
      const res = await apiRequest<any>(url);
      const map: Record<number, ToothStatus> = {};
      for (const row of res?.latestTeeth || []) {
        const num = Number(row.tooth_number);
        map[num] = {
          number: num,
          condition: (row.condition_code || 'HEALTHY') as ToothConditionCode,
          surface: row.tooth_surface || '',
          note: row.notes || '',
          dirty: false,
        };
      }
      setToothData(map);
      setHistory(res?.history || []);
    } catch (err: any) {
      showToast('error', err.message || 'Không thể tải sơ đồ răng bệnh nhân');
      setToothData({});
      setHistory([]);
    } finally {
      setLoadingChart(false);
    }
  }, [paramEncounterId]);

  useEffect(() => {
    if (selectedPatientId) {
      loadOdontogram(selectedPatientId);
    }
  }, [selectedPatientId, loadOdontogram]);

  const updateSelectedTooth = (patch: Partial<ToothStatus>) => {
    if (!selectedTooth) return;
    setToothData((prev) => {
      const current = prev[selectedTooth] || {
        number: selectedTooth,
        condition: 'HEALTHY' as ToothConditionCode,
        surface: '',
        note: '',
      };
      const nextCondition = patch.condition ?? current.condition;
      const nextSurface =
        nextCondition === 'HEALTHY' || nextCondition === 'MISSING'
          ? ''
          : patch.surface !== undefined
          ? patch.surface
          : current.surface;
      return {
        ...prev,
        [selectedTooth]: {
          ...current,
          ...patch,
          condition: nextCondition,
          surface: nextSurface,
          dirty: true,
        },
      };
    });
  };

  const toggleSurface = (surfaceCode: string) => {
    if (!selectedTooth) return;
    const current = toothData[selectedTooth]?.surface || '';
    const chars = current.split('').filter(Boolean);
    const exists = chars.includes(surfaceCode);
    const updated = exists ? chars.filter((c) => c !== surfaceCode) : [...chars, surfaceCode];
    updateSelectedTooth({ surface: updated.join('') });
  };

  const handleSaveOdontogram = async () => {
    if (!selectedPatientId) {
      showToast('error', 'Vui lòng chọn bệnh nhân trước khi lưu sơ đồ răng');
      return;
    }

    const dirtyTeeth = Object.values(toothData).filter((t) => t.dirty);
    const payloadTeeth =
      dirtyTeeth.length > 0
        ? dirtyTeeth
        : selectedTooth && toothData[selectedTooth]
        ? [toothData[selectedTooth]]
        : [];

    if (payloadTeeth.length === 0) {
      showToast('error', 'Chưa có thay đổi nào trên sơ đồ răng để lưu');
      return;
    }

    setSaving(true);
    try {
      await apiRequest(`/odontograms/patient/${selectedPatientId}`, {
        method: 'PUT',
        body: JSON.stringify({
          encounterId: paramEncounterId ? Number(paramEncounterId) : undefined,
          teeth: payloadTeeth.map((t) => ({
            toothNumber: t.number,
            conditionCode: t.condition,
            toothSurface: t.surface || null,
            notes: t.note || null,
          })),
        }),
      });
      await loadOdontogram(selectedPatientId);
      showToast('success', `Đã lưu ${payloadTeeth.length} răng vào sơ đồ FDI của bệnh nhân`);
    } catch (err: any) {
      showToast('error', err.message || 'Không thể lưu sơ đồ răng FDI');
    } finally {
      setSaving(false);
    }
  };

  const renderToothBox = (num: number) => {
    const data = toothData[num];
    const meta = getConditionMeta(data?.condition);
    const isSelected = selectedTooth === num;
    const isDirty = Boolean(data?.dirty);

    return (
      <button
        key={num}
        type="button"
        onClick={() => setSelectedTooth(num)}
        style={{
          width: '48px',
          minHeight: '70px',
          borderRadius: '8px',
          border: isSelected ? '2.5px solid #0f172a' : isDirty ? '2px dashed #f59e0b' : '1.5px solid #cbd5e1',
          background: meta.bgSoft,
          color: meta.textColor,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0.35rem 0.2rem',
          cursor: 'pointer',
          boxShadow: isSelected ? '0 0 0 3px rgba(13, 148, 136, 0.35)' : 'none',
          transform: isSelected ? 'scale(1.06)' : 'scale(1)',
          transition: 'all 0.15s ease',
        }}
      >
        <span style={{ fontSize: '0.8rem', fontWeight: 800 }}>{num}</span>
        <div
          style={{
            width: '18px',
            height: '18px',
            borderRadius: '50%',
            border: '1.5px solid currentColor',
            fontSize: '0.58rem',
            fontWeight: 800,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: 0.9,
          }}
        >
          {data?.surface ? data.surface.slice(0, 3) : ''}
        </div>
        <span
          style={{
            fontSize: '0.62rem',
            fontWeight: 700,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            width: '100%',
            textAlign: 'center',
          }}
        >
          {meta.shortLabel}
        </span>
      </button>
    );
  };

  const selectedPatientObj = patients.find((p) => String(p.id) === selectedPatientId);
  const dirtyCount = Object.values(toothData).filter((t) => t.dirty).length;
  const abnormalList = Object.values(toothData)
    .filter((t) => t.condition !== 'HEALTHY')
    .sort((a, b) => a.number - b.number);

  const upperRight = dentitionMode === 'ADULT' ? FDI_ADULT_UPPER_RIGHT : FDI_PEDIATRIC_UPPER_RIGHT;
  const upperLeft = dentitionMode === 'ADULT' ? FDI_ADULT_UPPER_LEFT : FDI_PEDIATRIC_UPPER_LEFT;
  const lowerRight = dentitionMode === 'ADULT' ? FDI_ADULT_LOWER_RIGHT : FDI_PEDIATRIC_LOWER_RIGHT;
  const lowerLeft = dentitionMode === 'ADULT' ? FDI_ADULT_LOWER_LEFT : FDI_PEDIATRIC_LOWER_LEFT;

  const activeToothState = selectedTooth ? toothData[selectedTooth] : undefined;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>
            Sơ Đồ Răng Tương Tác FDI (Interactive Odontogram)
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
            Ghi nhận tình trạng từng răng &amp; mặt răng (O, M, D, B, L) đồng bộ trực tiếp vào hồ sơ EMR
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          {paramEncounterId && (
            <Link to={`/dentist/encounters?encounterId=${paramEncounterId}`} className="btn btn-secondary">
              <ArrowLeft size={15} /> Quay Lại Bệnh Án #{paramEncounterId}
            </Link>
          )}
          <button
            type="button"
            onClick={() => selectedPatientId && loadOdontogram(selectedPatientId)}
            className="btn btn-secondary"
          >
            <RotateCcw size={15} /> Tải Lại Từ Hồ Sơ
          </button>
          <button
            type="button"
            onClick={handleSaveOdontogram}
            disabled={saving || !selectedPatientId}
            className="btn btn-primary"
            style={{ padding: '0.65rem 1.5rem' }}
          >
            <Save size={16} />
            {saving ? 'Đang lưu...' : dirtyCount > 0 ? `Lưu ${dirtyCount} Thay Đổi FDI` : 'Lưu Sơ Đồ Răng'}
          </button>
        </div>
      </div>

      {/* Thanh chọn bệnh nhân & chuyển hàm răng */}
      <div className="glass-panel" style={{ padding: '1rem 1.25rem', marginBottom: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: '280px' }}>
          <User size={18} color="#0d9488" />
          <label style={{ fontWeight: 700, fontSize: '0.88rem', whiteSpace: 'nowrap' }}>Bệnh nhân:</label>
          <select
            className="form-input"
            style={{ maxWidth: '380px' }}
            value={selectedPatientId}
            onChange={(e) => setSelectedPatientId(e.target.value)}
          >
            <option value="">-- Chọn bệnh nhân để xem/khám sơ đồ răng --</option>
            {patients.map((pt) => (
              <option key={pt.id} value={pt.id}>
                {pt.full_name} ({pt.patient_code}) — {pt.phone}
              </option>
            ))}
          </select>
          {paramEncounterId && (
            <span className="badge badge-info">Đang gắn Bệnh án #{paramEncounterId}</span>
          )}
        </div>

        <div style={{ display: 'flex', gap: '0.4rem' }}>
          <button
            type="button"
            onClick={() => {
              setDentitionMode('ADULT');
              setSelectedTooth(36);
            }}
            className="btn"
            style={{
              background: dentitionMode === 'ADULT' ? '#0d9488' : '#f1f5f9',
              color: dentitionMode === 'ADULT' ? '#fff' : '#475569',
              fontSize: '0.82rem',
            }}
          >
            Răng Vĩnh Viễn (11–48)
          </button>
          <button
            type="button"
            onClick={() => {
              setDentitionMode('PEDIATRIC');
              setSelectedTooth(55);
            }}
            className="btn"
            style={{
              background: dentitionMode === 'PEDIATRIC' ? '#0d9488' : '#f1f5f9',
              color: dentitionMode === 'PEDIATRIC' ? '#fff' : '#475569',
              fontSize: '0.82rem',
            }}
          >
            Răng Sữa Trẻ Em (51–85)
          </button>
        </div>
      </div>

      {message && (
        <div
          style={{
            padding: '0.85rem 1rem',
            background: message.type === 'success' ? '#ecfdf5' : '#fef2f2',
            color: message.type === 'success' ? '#065f46' : '#991b1b',
            borderRadius: '8px',
            marginBottom: '1.25rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontWeight: 600,
          }}
        >
          {message.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          {message.text}
        </div>
      )}

      {/* Main Canvas + Inspector */}
      <div className="grid grid-cols-3 gap-6" style={{ marginBottom: '1.5rem' }}>
        <div className="glass-panel" style={{ gridColumn: 'span 2', padding: '1.75rem', opacity: loadingChart ? 0.65 : 1 }}>
          {/* Upper Jaw */}
          <div style={{ marginBottom: '1.75rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.6rem' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b' }}>
                {dentitionMode === 'ADULT' ? 'CUNG 1 (PHẢI TRÊN)' : 'CUNG 5 (SỮA PHẢI TRÊN)'}
              </span>
              <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0d9488' }}>HÀM TRÊN (MAXILLARY)</span>
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b' }}>
                {dentitionMode === 'ADULT' ? 'CUNG 2 (TRÁI TRÊN)' : 'CUNG 6 (SỮA TRÁI TRÊN)'}
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', gap: '1.25rem', background: '#f8fafc', padding: '1.1rem', borderRadius: '12px', border: '1px solid #e2e8f0', overflowX: 'auto' }}>
              <div style={{ display: 'flex', gap: '0.35rem' }}>{upperRight.map(renderToothBox)}</div>
              <div style={{ width: '2px', background: '#cbd5e1', flexShrink: 0 }} />
              <div style={{ display: 'flex', gap: '0.35rem' }}>{upperLeft.map(renderToothBox)}</div>
            </div>
          </div>

          {/* Lower Jaw */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.6rem' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b' }}>
                {dentitionMode === 'ADULT' ? 'CUNG 4 (PHẢI DƯỚI)' : 'CUNG 8 (SỮA PHẢI DƯỚI)'}
              </span>
              <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0d9488' }}>HÀM DƯỚI (MANDIBULAR)</span>
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b' }}>
                {dentitionMode === 'ADULT' ? 'CUNG 3 (TRÁI DƯỚI)' : 'CUNG 7 (SỮA TRÁI DƯỚI)'}
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', gap: '1.25rem', background: '#f8fafc', padding: '1.1rem', borderRadius: '12px', border: '1px solid #e2e8f0', overflowX: 'auto' }}>
              <div style={{ display: 'flex', gap: '0.35rem' }}>{lowerRight.map(renderToothBox)}</div>
              <div style={{ width: '2px', background: '#cbd5e1', flexShrink: 0 }} />
              <div style={{ display: 'flex', gap: '0.35rem' }}>{lowerLeft.map(renderToothBox)}</div>
            </div>
          </div>

          {/* Legend */}
          <div style={{ display: 'flex', gap: '0.85rem', flexWrap: 'wrap', marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid #e2e8f0', fontSize: '0.78rem' }}>
            {TOOTH_CONDITIONS.filter((c) => c.code !== 'HEALTHY').map((c) => (
              <span key={c.code} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ width: '12px', height: '12px', background: c.color, borderRadius: '3px', display: 'inline-block' }} />
                {c.label.split(' (')[0]}
              </span>
            ))}
          </div>

          {/* Tóm tắt các răng có bệnh lý / can thiệp */}
          <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid #e2e8f0' }}>
            <h4 style={{ fontSize: '0.88rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.6rem' }}>
              Tổng Kết Răng Bất Thường / Đã Can Thiệp ({abnormalList.length})
              {selectedPatientObj ? ` — ${selectedPatientObj.full_name}` : ''}
            </h4>
            {abnormalList.length === 0 ? (
              <p style={{ fontSize: '0.82rem', color: '#64748b', margin: 0 }}>
                Chưa ghi nhận răng nào bất thường trên sơ đồ FDI của bệnh nhân này.
              </p>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                {abnormalList.map((item) => {
                  const meta = getConditionMeta(item.condition);
                  return (
                    <button
                      key={item.number}
                      type="button"
                      onClick={() => setSelectedTooth(item.number)}
                      style={{
                        padding: '0.35rem 0.7rem',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        background: '#ffffff',
                        fontSize: '0.78rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                      }}
                    >
                      <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: meta.color }} />
                      <strong>R{item.number}</strong>
                      <span>{meta.shortLabel}</span>
                      {item.surface && <span style={{ color: '#64748b' }}>({item.surface})</span>}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Col: Tooth Inspector */}
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          {selectedTooth ? (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.75rem' }}>
                <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                  Răng FDI #{selectedTooth}
                </h3>
                <span className="badge badge-info">
                  {getConditionMeta(activeToothState?.condition).label.split(' (')[0]}
                </span>
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label className="form-label">1. Chọn tình trạng răng:</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.35rem' }}>
                  {TOOTH_CONDITIONS.map((opt) => {
                    const isChecked = (activeToothState?.condition || 'HEALTHY') === opt.code;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => updateSelectedTooth({ condition: opt.code })}
                        style={{
                          padding: '0.45rem 0.75rem',
                          borderRadius: '6px',
                          border: isChecked ? '2px solid #0d9488' : '1px solid #e2e8f0',
                          background: isChecked ? '#f0fdfa' : '#ffffff',
                          textAlign: 'left',
                          fontSize: '0.83rem',
                          fontWeight: 600,
                          color: '#0f172a',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                        }}
                      >
                        <span style={{ width: '10px', height: '10px', borderRadius: '3px', background: opt.color }} />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {activeToothState?.condition !== 'MISSING' && activeToothState?.condition !== 'HEALTHY' && (
                <div style={{ marginBottom: '1rem' }}>
                  <label className="form-label">2. Mặt răng bị ảnh hưởng (FDI Surfaces):</label>
                  <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                    {TOOTH_SURFACES.map((sf) => {
                      const active = (activeToothState?.surface || '').includes(sf.code);
                      return (
                        <button
                          key={sf.code}
                          type="button"
                          onClick={() => toggleSurface(sf.code)}
                          title={sf.label}
                          style={{
                            padding: '0.35rem 0.6rem',
                            borderRadius: '6px',
                            border: active ? '2px solid #0d9488' : '1px solid #cbd5e1',
                            background: active ? '#0d9488' : '#fff',
                            color: active ? '#fff' : '#0f172a',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          {sf.code}
                        </button>
                      );
                    })}
                  </div>
                  <div style={{ fontSize: '0.73rem', color: '#64748b', marginTop: '0.25rem' }}>
                    O: Nhai • M: Gần • D: Xa • B: Ngoài • L: Trong
                  </div>
                </div>
              )}

              <div className="form-group">
                <label className="form-label">3. Ghi chú chuyên môn:</label>
                <textarea
                  className="form-textarea"
                  rows={3}
                  placeholder="Ghi chú mức độ sâu răng, kế hoạch chữa tủy, bọc sứ..."
                  value={activeToothState?.note || ''}
                  onChange={(e) => updateSelectedTooth({ note: e.target.value })}
                />
              </div>

              {selectedPatientId && (
                <Link
                  to={`/dentist/treatment-plans?patientId=${selectedPatientId}&toothCode=${selectedTooth}${paramEncounterId ? `&encounterId=${paramEncounterId}` : ''}`}
                  className="btn btn-secondary"
                  style={{ width: '100%', justifyContent: 'center', fontSize: '0.84rem' }}
                >
                  <HeartHandshake size={15} /> Lập Phác Đồ Cho Răng #{selectedTooth}
                </Link>
              )}
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '3rem 1rem', color: '#94a3b8' }}>
              <Activity size={36} style={{ margin: '0 auto 1rem auto', opacity: 0.5 }} />
              <p>Nhấp vào bất kỳ răng nào trên sơ đồ hàm để chẩn đoán &amp; ghi chú điều trị</p>
            </div>
          )}
        </div>
      </div>

      {/* Lịch sử cập nhật răng gần đây */}
      {history.length > 0 && (
        <div className="glass-panel" style={{ padding: '1.25rem 1.5rem' }}>
          <h3 style={{ fontSize: '0.98rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.75rem' }}>
            Lịch Sử Ghi Nhận Sơ Đồ Răng ({history.length})
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '0.6rem' }}>
            {history.slice(0, 12).map((h) => {
              const meta = getConditionMeta(h.condition_code);
              return (
                <div
                  key={h.id}
                  style={{
                    padding: '0.65rem 0.85rem',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    background: '#f8fafc',
                    fontSize: '0.8rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, color: '#0f172a' }}>
                    <span>Răng {h.tooth_number}{h.tooth_surface ? ` (${h.tooth_surface})` : ''}</span>
                    <span style={{ color: meta.color }}>{meta.shortLabel}</span>
                  </div>
                  <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '0.2rem' }}>
                    {String(h.updated_at || h.created_at || '').slice(0, 16)}
                    {h.dentist_name ? ` • ${h.dentist_name}` : ''}
                  </div>
                  {h.notes && <div style={{ fontSize: '0.75rem', color: '#475569', marginTop: '0.2rem' }}>{h.notes}</div>}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
