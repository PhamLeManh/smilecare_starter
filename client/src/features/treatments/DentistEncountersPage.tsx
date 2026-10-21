import React, { useState } from 'react';
import { FileText, Save, CheckCircle2, User, Plus, Pill } from 'lucide-react';

export const DentistEncountersPage: React.FC = () => {
  const [patientCode, setPatientCode] = useState('BN-2026-0042');
  const [patientName, setPatientName] = useState('Hoàng Minh Tuấn');
  const [chiefComplaint, setChiefComplaint] = useState('Đau nhức ê buốt vùng răng hàm dưới bên trái');
  const [diagnosis, setDiagnosis] = useState('Sâu răng độ 3 lan vào tủy răng 36, viêm quanh chóp răng');
  const [procedureNotes, setProcedureNotes] = useState('Mở tủy vi phẫu răng 36, đặt buồng tủy diệt khuẩn, hẹn buổi 2 đo chiều dài ống tủy');
  const [prescription, setPrescription] = useState('1. Amoxicillin 500mg x 14 viên (Uống 1v x 2 lần/ngày sau ăn)\n2. Ibuprofen 400mg x 10 viên (Uống khi đau)\n3. Nước súc miệng Medoral 250ml');
  const [success, setSuccess] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSuccess(true);
    setTimeout(() => setSuccess(false), 3000);
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>
            Hồ Sơ Bệnh Án Lâm Sàng (EMR)
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
            Ghi nhận chẩn đoán, diễn tiến thủ thuật điều trị và kê đơn thuốc cho bệnh nhân
          </p>
        </div>
      </div>

      {success && (
        <div style={{ padding: '0.85rem 1rem', background: '#ecfdf5', color: '#065f46', borderRadius: '8px', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <CheckCircle2 size={18} /> Đã lưu bệnh án điện tử và gửi thông tin đơn thuốc thành công!
        </div>
      )}

      <form onSubmit={handleSave} className="glass-panel" style={{ padding: '2rem' }}>
        <div className="grid grid-cols-2 gap-4" style={{ marginBottom: '1.5rem' }}>
          <div className="form-group">
            <label className="form-label">Mã bệnh nhân</label>
            <input
              type="text"
              className="form-input"
              value={patientCode}
              onChange={(e) => setPatientCode(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Họ và tên bệnh nhân</label>
            <input
              type="text"
              className="form-input"
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Lý do đến khám (Chief Complaint) *</label>
          <textarea
            className="form-textarea"
            rows={2}
            value={chiefComplaint}
            onChange={(e) => setChiefComplaint(e.target.value)}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label">Chẩn đoán xác định của Bác sĩ (Diagnosis) *</label>
          <input
            type="text"
            className="form-input"
            value={diagnosis}
            onChange={(e) => setDiagnosis(e.target.value)}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label">Diễn tiến thủ thuật & Vật liệu sử dụng *</label>
          <textarea
            className="form-textarea"
            rows={3}
            value={procedureNotes}
            onChange={(e) => setProcedureNotes(e.target.value)}
            required
          />
        </div>

        <div className="form-group">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
            <Pill size={16} color="#0d9488" />
            <label className="form-label" style={{ marginBottom: 0 }}>Đơn thuốc & Hướng dẫn điều trị tại nhà:</label>
          </div>
          <textarea
            className="form-textarea"
            rows={4}
            value={prescription}
            onChange={(e) => setPrescription(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1.5rem' }}>
          <button type="submit" className="btn btn-primary" style={{ padding: '0.75rem 2rem' }}>
            <Save size={16} /> Lưu Bệnh Án & Ký Điện Tử
          </button>
        </div>
      </form>
    </div>
  );
};
