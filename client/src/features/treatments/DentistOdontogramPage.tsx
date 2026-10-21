import React, { useState } from 'react';
import { Activity, CheckCircle2, Save, RotateCcw, AlertCircle } from 'lucide-react';

interface ToothStatus {
  number: number;
  condition: 'HEALTHY' | 'CARIES' | 'PULPITIS' | 'CROWN' | 'IMPLANT' | 'FILLED' | 'MISSING' | 'EXTRACTION_INDICATED';
  note?: string;
}

export const DentistOdontogramPage: React.FC = () => {
  const [selectedPatient, setSelectedPatient] = useState('Hoàng Minh Tuấn (BN-2026-0042)');
  const [selectedTooth, setSelectedTooth] = useState<number | null>(36);
  const [toothData, setToothData] = useState<Record<number, ToothStatus>>({
    36: { number: 36, condition: 'CARIES', note: 'Sâu ngà kẽ gần, ê buốt lạnh' },
    46: { number: 46, condition: 'FILLED', note: 'Đã trám composite cách đây 2 năm' },
    16: { number: 16, condition: 'CROWN', note: 'Răng sứ Cercon HT' },
    26: { number: 26, condition: 'IMPLANT', note: 'Trụ Straumann Thụy Sĩ' },
    18: { number: 18, condition: 'EXTRACTION_INDICATED', note: 'Răng khôn mọc lệch má, hay nhét thức ăn' },
    28: { number: 28, condition: 'EXTRACTION_INDICATED', note: 'Răng khôn mọc ngang' },
    38: { number: 38, condition: 'MISSING', note: 'Đã nhổ' },
    48: { number: 48, condition: 'CARIES', note: 'Sâu mặt nhai' },
  });

  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  // Cung 1: 18 -> 11, Cung 2: 21 -> 28
  const upperRight = [18, 17, 16, 15, 14, 13, 12, 11];
  const upperLeft = [21, 22, 23, 24, 25, 26, 27, 28];

  // Cung 4: 48 -> 41, Cung 3: 31 -> 38
  const lowerRight = [48, 47, 46, 45, 44, 43, 42, 41];
  const lowerLeft = [31, 32, 33, 34, 35, 36, 37, 38];

  const getToothColor = (condition?: string) => {
    switch (condition) {
      case 'CARIES': return '#ef4444'; // Đỏ (Sâu răng)
      case 'PULPITIS': return '#8b5cf6'; // Tím (Viêm tủy)
      case 'CROWN': return '#0284c7'; // Xanh biển (Răng sứ)
      case 'IMPLANT': return '#f59e0b'; // Vàng cam (Implant)
      case 'FILLED': return '#0d9488'; // Xanh ngọc (Đã trám)
      case 'MISSING': return '#94a3b8'; // Xám nhạt (Mất răng)
      case 'EXTRACTION_INDICATED': return '#dc2626'; // Đỏ đậm (Chỉ định nhổ)
      default: return '#ffffff'; // Khỏe mạnh
    }
  };

  const getConditionLabel = (condition?: string) => {
    switch (condition) {
      case 'CARIES': return 'Sâu răng';
      case 'PULPITIS': return 'Viêm tủy';
      case 'CROWN': return 'Bọc răng sứ';
      case 'IMPLANT': return 'Trụ Implant';
      case 'FILLED': return 'Đã trám thẩm mỹ';
      case 'MISSING': return 'Đã mất răng';
      case 'EXTRACTION_INDICATED': return 'Chỉ định nhổ bỏ';
      default: return 'Khỏe mạnh bình thường';
    }
  };

  const updateSelectedToothCondition = (newCondition: ToothStatus['condition'], noteText?: string) => {
    if (!selectedTooth) return;
    setToothData({
      ...toothData,
      [selectedTooth]: {
        number: selectedTooth,
        condition: newCondition,
        note: noteText ?? toothData[selectedTooth]?.note ?? '',
      },
    });
  };

  const handleSaveOdontogram = () => {
    setSavedMessage(`Đã lưu sơ đồ răng và bệnh án cho bệnh nhân ${selectedPatient}`);
    setTimeout(() => setSavedMessage(null), 3000);
  };

  const renderToothBox = (num: number) => {
    const data = toothData[num];
    const isSelected = selectedTooth === num;
    const bgColor = getToothColor(data?.condition);
    const isSpecial = data && data.condition !== 'HEALTHY';

    return (
      <button
        key={num}
        type="button"
        onClick={() => setSelectedTooth(num)}
        style={{
          width: '46px',
          height: '62px',
          borderRadius: '8px',
          border: isSelected ? '2.5px solid #0f172a' : '1.5px solid #cbd5e1',
          background: isSpecial ? bgColor : '#ffffff',
          color: isSpecial && data.condition !== 'MISSING' ? '#ffffff' : '#0f172a',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0.35rem 0.2rem',
          cursor: 'pointer',
          boxShadow: isSelected ? '0 0 0 3px rgba(13, 148, 136, 0.35)' : 'none',
          transform: isSelected ? 'scale(1.08)' : 'scale(1)',
          transition: 'all 0.15s ease',
          position: 'relative',
        }}
      >
        <span style={{ fontSize: '0.8rem', fontWeight: 800 }}>{num}</span>
        <div style={{ width: '18px', height: '18px', borderRadius: '50%', border: '1px solid currentColor', opacity: 0.7 }} />
        <span style={{ fontSize: '0.62rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', width: '100%', textAlign: 'center' }}>
          {data ? data.condition.slice(0, 4) : 'OK'}
        </span>
      </button>
    );
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>
            Sơ Đồ Răng Tương Tác FDI (Interactive Odontogram)
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
            Đang khám bệnh nhân: <strong style={{ color: '#0d9488' }}>{selectedPatient}</strong>
          </p>
        </div>

        <button onClick={handleSaveOdontogram} className="btn btn-primary" style={{ padding: '0.65rem 1.5rem' }}>
          <Save size={16} /> Lưu Sơ Đồ Răng Vào Hồ Sơ EMR
        </button>
      </div>

      {savedMessage && (
        <div style={{ padding: '0.85rem 1rem', background: '#ecfdf5', color: '#065f46', borderRadius: '8px', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <CheckCircle2 size={18} /> {savedMessage}
        </div>
      )}

      {/* Main Odontogram Canvas & Legend */}
      <div className="grid grid-cols-3 gap-6" style={{ marginBottom: '2rem' }}>
        {/* Left 2 Cols: FDI Chart */}
        <div className="glass-panel" style={{ gridColumn: 'span 2', padding: '2rem' }}>
          {/* Upper Jaw */}
          <div style={{ marginBottom: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b' }}>CUNG 1 (PHẢI TRÊN)</span>
              <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0d9488' }}>HÀM TRÊN (MAXILLARY)</span>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b' }}>CUNG 2 (TRÁI TRÊN)</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', gap: '1.5rem', background: '#f8fafc', padding: '1.25rem', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                {upperRight.map(renderToothBox)}
              </div>
              <div style={{ width: '2px', background: '#cbd5e1' }} />
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                {upperLeft.map(renderToothBox)}
              </div>
            </div>
          </div>

          {/* Lower Jaw */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b' }}>CUNG 4 (PHẢI DƯỚI)</span>
              <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0d9488' }}>HÀM DƯỚI (MANDIBULAR)</span>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b' }}>CUNG 3 (TRÁI DƯỚI)</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', gap: '1.5rem', background: '#f8fafc', padding: '1.25rem', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                {lowerRight.map(renderToothBox)}
              </div>
              <div style={{ width: '2px', background: '#cbd5e1' }} />
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                {lowerLeft.map(renderToothBox)}
              </div>
            </div>
          </div>

          {/* Legend */}
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginTop: '2rem', paddingTop: '1.25rem', borderTop: '1px solid #e2e8f0', fontSize: '0.78rem' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ width: '12px', height: '12px', background: '#ef4444', borderRadius: '3px' }} /> Sâu răng
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ width: '12px', height: '12px', background: '#8b5cf6', borderRadius: '3px' }} /> Viêm tủy
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ width: '12px', height: '12px', background: '#0284c7', borderRadius: '3px' }} /> Răng sứ
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ width: '12px', height: '12px', background: '#f59e0b', borderRadius: '3px' }} /> Implant
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ width: '12px', height: '12px', background: '#0d9488', borderRadius: '3px' }} /> Đã trám
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ width: '12px', height: '12px', background: '#dc2626', borderRadius: '3px' }} /> Chỉ định nhổ
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ width: '12px', height: '12px', background: '#94a3b8', borderRadius: '3px' }} /> Mất răng
            </span>
          </div>
        </div>

        {/* Right Col: Tooth Inspector & Diagnosis Panel */}
        <div className="glass-panel" style={{ padding: '1.75rem' }}>
          {selectedTooth ? (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.75rem' }}>
                <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a' }}>
                  Răng Số #{selectedTooth}
                </h3>
                <span className="badge badge-info">
                  {getConditionLabel(toothData[selectedTooth]?.condition)}
                </span>
              </div>

              <div style={{ marginBottom: '1.25rem' }}>
                <label className="form-label">Chọn tình trạng răng:</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.4rem' }}>
                  {[
                    { code: 'HEALTHY', label: 'Bình thường (Khỏe mạnh)' },
                    { code: 'CARIES', label: 'Sâu răng (Caries)' },
                    { code: 'PULPITIS', label: 'Viêm tủy cấp / mạn' },
                    { code: 'CROWN', label: 'Bọc răng sứ' },
                    { code: 'IMPLANT', label: 'Cấy ghép trụ Implant' },
                    { code: 'FILLED', label: 'Trám răng composite' },
                    { code: 'EXTRACTION_INDICATED', label: 'Chỉ định nhổ răng' },
                    { code: 'MISSING', label: 'Mất răng' },
                  ].map((opt) => (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => updateSelectedToothCondition(opt.code as any)}
                      style={{
                        padding: '0.5rem 0.75rem',
                        borderRadius: '6px',
                        border: toothData[selectedTooth]?.condition === opt.code ? '2px solid #0d9488' : '1px solid #e2e8f0',
                        background: toothData[selectedTooth]?.condition === opt.code ? '#f0fdfa' : '#ffffff',
                        textAlign: 'left',
                        fontSize: '0.85rem',
                        fontWeight: 600,
                        color: '#0f172a',
                        cursor: 'pointer',
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Ghi chú chuyên môn:</label>
                <textarea
                  className="form-textarea"
                  rows={3}
                  placeholder="Ghi chú bệnh lý hoặc chỉ định thủ thuật..."
                  value={toothData[selectedTooth]?.note || ''}
                  onChange={(e) => updateSelectedToothCondition(toothData[selectedTooth]?.condition || 'HEALTHY', e.target.value)}
                />
              </div>
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '3rem 1rem', color: '#94a3b8' }}>
              <Activity size={36} style={{ margin: '0 auto 1rem auto', opacity: 0.5 }} />
              <p>Nhấp vào bất kỳ răng nào trên sơ đồ hàm để chẩn đoán & ghi chú điều trị</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
