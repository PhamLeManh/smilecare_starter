import React, { useState, useEffect } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { FileText, DollarSign, Activity, FileX } from 'lucide-react';
import { apiRequest } from '../../services/api';

export const MyRecordsPage: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'treatments' | 'invoices'>('treatments');
  const [encounters, setEncounters] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchMyRecords = async () => {
      setLoading(true);
      try {
        const res = await apiRequest<any>('/patients/me/appointments');
        const list = Array.isArray(res?.data?.data)
          ? res.data.data
          : Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res)
          ? res
          : [];
        setEncounters(list.filter((a: any) => a.status === 'COMPLETED'));
      } catch {
        setEncounters([]);
      } finally {
        setLoading(false);
      }
    };

    fetchMyRecords();
  }, []);

  return (
    <div className="container" style={{ padding: '3.5rem 1.5rem', maxWidth: '960px' }}>
      <div style={{ marginBottom: '2.5rem' }}>
        <h1 style={{ fontSize: '1.85rem', fontWeight: 800, color: '#0f172a' }}>Hồ Sơ Y Tế & Hóa Đơn Của Tôi</h1>
        <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
          Mã bệnh nhân: <strong style={{ color: '#0d9488' }}>{user?.patient?.patient_code || 'Chưa cấp'}</strong> • Bệnh nhân: <strong>{user?.fullName || 'Bệnh nhân'}</strong>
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

      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>Đang tải dữ liệu hồ sơ...</div>
      ) : activeTab === 'treatments' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {encounters.length === 0 ? (
            <div className="glass-panel" style={{ textAlign: 'center', padding: '4rem 2rem' }}>
              <FileX size={36} style={{ margin: '0 auto 1rem auto', color: '#94a3b8' }} />
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.5rem' }}>
                Chưa có lịch sử khám điều trị
              </h3>
              <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
                Khi bạn hoàn thành các buổi khám tại SmileCare, kết quả chẩn đoán và đơn thuốc sẽ xuất hiện tại đây.
              </p>
            </div>
          ) : (
            encounters.map((enc) => (
              <div key={enc.id} className="glass-panel" style={{ padding: '2rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.75rem' }}>
                  <div>
                    <strong style={{ fontSize: '1.1rem', color: '#0f172a' }}>{enc.service_name || 'Buổi Khám'}</strong>
                    <div style={{ fontSize: '0.8rem', color: '#64748b' }}>Ngày khám: {enc.appointment_date} • Bác sĩ: {enc.dentist_name}</div>
                  </div>
                  <span className="badge badge-success">Đã hoàn thành</span>
                </div>
                <div style={{ fontSize: '0.9rem', color: '#475569' }}>
                  {enc.booking_notes || 'Khám và tư vấn theo yêu cầu'}
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {invoices.length === 0 ? (
            <div className="glass-panel" style={{ textAlign: 'center', padding: '4rem 2rem' }}>
              <DollarSign size={36} style={{ margin: '0 auto 1rem auto', color: '#94a3b8' }} />
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.5rem' }}>
                Chưa có hóa đơn nào
              </h3>
              <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
                Các khoản chi phí điều trị và phiếu thu điện tử sẽ được hiển thị tại đây sau khi thanh toán.
              </p>
            </div>
          ) : (
            invoices.map((inv) => (
              <div key={inv.id} className="glass-panel" style={{ padding: '2rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <strong style={{ fontSize: '1.1rem', color: '#0f172a' }}>{inv.invoiceCode}</strong>
                    <div style={{ fontSize: '0.8rem', color: '#64748b' }}>Ngày lập: {inv.date}</div>
                  </div>
                  <span className="badge badge-success">Đã thanh toán</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
