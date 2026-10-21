import React, { useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { FileText, DollarSign, Activity, CheckCircle2, Download, Eye } from 'lucide-react';

export const MyRecordsPage: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'treatments' | 'invoices'>('treatments');

  const encounters = [
    {
      id: 1,
      date: '2026-09-15',
      code: 'LK-20260915-002',
      dentistName: 'ThS. BS. Nguyễn Hoàng Nam',
      chiefComplaint: 'Khám định kỳ & răng số 36 bị sâu kẽ',
      diagnosis: 'Sâu ngà nông răng 36, viêm nướu nhẹ vùng răng cửa dưới',
      procedureDone: 'Cạo vôi răng toàn hàm, trám composite răng 36',
      prescription: 'Nước súc miệng Chlorhexidine 0.12%, Panadol 500mg (khi đau)',
      status: 'COMPLETED',
    },
    {
      id: 2,
      date: '2026-04-10',
      code: 'LK-20260410-001',
      dentistName: 'BS. CKI. Lê Thị Mai Phương',
      chiefComplaint: 'Tẩy trắng răng đón hè',
      diagnosis: 'Nhiễm màu ngoại sinh do trà/cà phê',
      procedureDone: 'Tẩy trắng răng Laser Whitening 3 chu kỳ',
      prescription: 'Gel chống ê buốt GC Tooth Mousse',
      status: 'COMPLETED',
    },
  ];

  const invoices = [
    {
      id: 1,
      invoiceCode: 'HD-20260915-001',
      date: '2026-09-15',
      serviceDesc: 'Cạo vôi răng (250k) + Trám răng composite 36 (450k)',
      totalAmount: '700.000 đ',
      paidAmount: '700.000 đ',
      balance: '0 đ',
      status: 'PAID',
      paymentMethod: 'Chuyển khoản VietQR',
    },
    {
      id: 2,
      invoiceCode: 'HD-20260410-002',
      date: '2026-04-10',
      serviceDesc: 'Tẩy trắng răng Laser Whitening',
      totalAmount: '1.800.000 đ',
      paidAmount: '1.800.000 đ',
      balance: '0 đ',
      status: 'PAID',
      paymentMethod: 'Thẻ tín dụng Visa',
    },
  ];

  return (
    <div className="container" style={{ padding: '3.5rem 1.5rem', maxWidth: '960px' }}>
      <div style={{ marginBottom: '2.5rem' }}>
        <h1 style={{ fontSize: '1.85rem', fontWeight: 800, color: '#0f172a' }}>Hồ Sơ Y Tế & Hóa Đơn Của Tôi</h1>
        <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
          Mã bệnh nhân: <strong style={{ color: '#0d9488' }}>{user?.patient?.patient_code || 'BN-2026-0101'}</strong> • Bệnh nhân: <strong>{user?.fullName || 'Nguyễn Bích Ngọc'}</strong>
        </p>

        {/* Tab switch */}
        <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.5rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.5rem' }}>
          <button
            onClick={() => setActiveTab('treatments')}
            className="btn"
            style={{
              background: activeTab === 'treatments' ? '#0d9488' : '#f1f5f9',
              color: activeTab === 'treatments' ? '#fff' : '#475569',
              padding: '0.5rem 1.25rem',
              fontSize: '0.9rem',
            }}
          >
            <Activity size={16} /> Lịch Sử Khám & Điều Trị
          </button>
          <button
            onClick={() => setActiveTab('invoices')}
            className="btn"
            style={{
              background: activeTab === 'invoices' ? '#0d9488' : '#f1f5f9',
              color: activeTab === 'invoices' ? '#fff' : '#475569',
              padding: '0.5rem 1.25rem',
              fontSize: '0.9rem',
            }}
          >
            <DollarSign size={16} /> Hóa Đơn & Thanh Toán
          </button>
        </div>
      </div>

      {activeTab === 'treatments' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {encounters.map((enc) => (
            <div key={enc.id} className="glass-panel" style={{ padding: '2rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.75rem' }}>
                <div>
                  <span style={{ fontSize: '0.8rem', color: '#64748b' }}>MÃ LƯỢT KHÁM:</span>
                  <strong style={{ color: '#0d9488', marginLeft: '0.5rem' }}>{enc.code}</strong>
                </div>
                <div style={{ fontSize: '0.85rem', color: '#64748b' }}>Ngày khám: {enc.date}</div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem', fontSize: '0.9rem' }}>
                <div>
                  <span style={{ color: '#64748b', display: 'block', fontSize: '0.8rem' }}>Bác sĩ phụ trách:</span>
                  <strong style={{ color: '#0f172a' }}>{enc.dentistName}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b', display: 'block', fontSize: '0.8rem' }}>Lý do khám:</span>
                  <span style={{ color: '#0f172a' }}>{enc.chiefComplaint}</span>
                </div>
              </div>

              <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '8px', fontSize: '0.875rem', marginBottom: '1rem' }}>
                <div style={{ marginBottom: '0.4rem' }}>
                  <strong style={{ color: '#0f766e' }}>Chẩn đoán y khoa:</strong> {enc.diagnosis}
                </div>
                <div style={{ marginBottom: '0.4rem' }}>
                  <strong style={{ color: '#0f766e' }}>Thủ thuật đã thực hiện:</strong> {enc.procedureDone}
                </div>
                <div>
                  <strong style={{ color: '#0f766e' }}>Đơn thuốc & Hướng dẫn:</strong> {enc.prescription}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                <button className="btn btn-secondary" style={{ padding: '0.4rem 0.85rem', fontSize: '0.825rem' }}>
                  <FileText size={14} /> Xuất Bệnh Án PDF
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {invoices.map((inv) => (
            <div key={inv.id} className="glass-panel" style={{ padding: '2rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.75rem' }}>
                <div>
                  <span style={{ fontSize: '0.8rem', color: '#64748b' }}>SỐ HÓA ĐƠN:</span>
                  <strong style={{ color: '#0d9488', marginLeft: '0.5rem' }}>{inv.invoiceCode}</strong>
                </div>
                <span className="badge badge-success">Đã thanh toán đủ</span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '1rem', fontSize: '0.9rem', marginBottom: '1rem' }}>
                <div>
                  <span style={{ color: '#64748b', display: 'block', fontSize: '0.8rem' }}>Khoản mục dịch vụ:</span>
                  <strong style={{ color: '#0f172a' }}>{inv.serviceDesc}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b', display: 'block', fontSize: '0.8rem' }}>Hình thức:</span>
                  <span style={{ color: '#0f172a' }}>{inv.paymentMethod}</span>
                </div>
                <div>
                  <span style={{ color: '#64748b', display: 'block', fontSize: '0.8rem' }}>Tổng chi phí:</span>
                  <strong style={{ color: '#0d9488', fontSize: '1.1rem' }}>{inv.totalAmount}</strong>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                <button className="btn btn-secondary" style={{ padding: '0.4rem 0.85rem', fontSize: '0.825rem' }}>
                  <Download size={14} /> Tải Phiếu Thu PDF
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
