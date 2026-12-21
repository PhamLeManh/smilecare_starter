import React, { useState, useEffect, useCallback } from 'react';
import {
  DollarSign,
  CheckCircle2,
  QrCode,
  Mail,
  Search,
  RefreshCw,
  CreditCard,
  X,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { apiRequest } from '../../services/api';
import { formatCurrencyVND } from '../treatments/clinicalConstants';

const STATUS_META: Record<string, { label: string; badge: string }> = {
  PENDING: { label: 'Chờ thanh toán', badge: 'badge-warning' },
  PARTIAL: { label: 'Thanh toán một phần', badge: 'badge-info' },
  PAID: { label: 'Đã thanh toán', badge: 'badge-success' },
  CANCELLED: { label: 'Đã hủy', badge: 'badge-danger' },
};

export const BillingInvoicesPage: React.FC = () => {
  const { user } = useAuth();
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modal chi tiết + QR + Thu tiền
  const [selectedInvoice, setSelectedInvoice] = useState<any | null>(null);
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payMethod, setPayMethod] = useState<'TRANSFER' | 'CASH' | 'CARD' | 'INSURANCE'>('TRANSFER');
  const [payRefCode, setPayRefCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sendingEmailId, setSendingEmailId] = useState<number | null>(null);

  const showToast = (type: 'success' | 'error', text: string) => {
    setBanner({ type, text });
    setTimeout(() => setBanner(null), 4500);
  };

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<any>('/invoices?limit=100');
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      setInvoices(list);
    } catch (err: any) {
      showToast('error', err.message || 'Không thể tải danh sách hóa đơn');
      setInvoices([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  const openInvoiceDetail = async (inv: any) => {
    try {
      const detail = await apiRequest<any>(`/invoices/${inv.id}`);
      setSelectedInvoice(detail);
      const remaining = Math.max(0, Number(detail.total_amount || 0) - Number(detail.paid_amount || 0));
      setPayAmount(remaining);
      setPayMethod('TRANSFER');
      setPayRefCode('');
    } catch (err: any) {
      showToast('error', err.message || 'Không thể tải chi tiết hóa đơn');
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice) return;
    setSubmitting(true);
    try {
      const updated = await apiRequest<any>(`/invoices/${selectedInvoice.id}/payments`, {
        method: 'POST',
        body: JSON.stringify({
          amount: Number(payAmount),
          method: payMethod,
          referenceCode: payRefCode.trim() || undefined,
        }),
      });
      setSelectedInvoice(updated);
      const remaining = Math.max(0, Number(updated.total_amount || 0) - Number(updated.paid_amount || 0));
      setPayAmount(remaining);
      await fetchInvoices();
      const mailNote = updated?.emailNotification?.message ? ` (${updated.emailNotification.message})` : '';
      showToast('success', `Đã ghi nhận thanh toán thành công!${mailNote}`);
    } catch (err: any) {
      showToast('error', err.message || 'Không thể ghi nhận thanh toán');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendEmail = async (invoiceId: number) => {
    setSendingEmailId(invoiceId);
    try {
      const res = await apiRequest<any>(`/invoices/${invoiceId}/send-email`, { method: 'POST' });
      showToast(res?.sent ? 'success' : 'error', res?.message || 'Đã xử lý gửi email hóa đơn');
    } catch (err: any) {
      showToast('error', err.message || 'Không thể gửi email hóa đơn');
    } finally {
      setSendingEmailId(null);
    }
  };

  const filtered = invoices.filter((inv) => {
    if (statusFilter !== 'ALL' && inv.status !== statusFilter) return false;
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      String(inv.invoice_number || '').toLowerCase().includes(q) ||
      String(inv.patient_name || '').toLowerCase().includes(q) ||
      String(inv.patient_code || '').toLowerCase().includes(q) ||
      String(inv.patient_phone || '').includes(q)
    );
  });

  const pendingCount = invoices.filter((i) => i.status === 'PENDING' || i.status === 'PARTIAL').length;
  const outstandingTotal = invoices
    .filter((i) => i.status === 'PENDING' || i.status === 'PARTIAL')
    .reduce((sum, i) => sum + Math.max(0, Number(i.total_amount || 0) - Number(i.paid_amount || 0)), 0);
  const collectedTotal = invoices
    .filter((i) => i.status !== 'CANCELLED')
    .reduce((sum, i) => sum + Number(i.paid_amount || 0), 0);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>
            Thu Ngân &amp; Hóa Đơn Thanh Toán
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
            Quản lý hóa đơn tự động từ bệnh án, hiển thị mã VietQR tại quầy, thu tiền &amp; gửi hóa đơn về Gmail bệnh nhân
          </p>
        </div>

        <button type="button" onClick={fetchInvoices} className="btn btn-secondary">
          <RefreshCw size={15} /> Làm Mới
        </button>
      </div>

      {/* Thống kê nhanh */}
      <div className="grid grid-cols-3 gap-6" style={{ marginBottom: '1.5rem' }}>
        <div className="glass-panel" style={{ padding: '1.25rem' }}>
          <div style={{ fontSize: '0.84rem', color: '#64748b', fontWeight: 600 }}>Hóa đơn chờ thu</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#d97706', margin: '0.25rem 0' }}>{pendingCount}</div>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Đang chờ thanh toán / một phần</div>
        </div>
        <div className="glass-panel" style={{ padding: '1.25rem' }}>
          <div style={{ fontSize: '0.84rem', color: '#64748b', fontWeight: 600 }}>Công nợ cần thu</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#0284c7', margin: '0.25rem 0' }}>
            {formatCurrencyVND(outstandingTotal)}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Số tiền còn lại trên hóa đơn</div>
        </div>
        <div className="glass-panel" style={{ padding: '1.25rem' }}>
          <div style={{ fontSize: '0.84rem', color: '#64748b', fontWeight: 600 }}>Đã thu thực tế</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#10b981', margin: '0.25rem 0' }}>
            {formatCurrencyVND(collectedTotal)}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Tổng các hóa đơn hiện có</div>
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

      {/* Bộ lọc */}
      <div className="glass-panel" style={{ padding: '1rem 1.25rem', marginBottom: '1.25rem', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: '240px', maxWidth: '380px' }}>
          <Search size={15} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
          <input
            className="form-input"
            style={{ paddingLeft: '2.2rem' }}
            placeholder="Tìm mã INV, tên bệnh nhân, SĐT..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
          {[
            { id: 'ALL', label: `Tất cả (${invoices.length})` },
            { id: 'PENDING', label: 'Chờ thanh toán' },
            { id: 'PARTIAL', label: 'Một phần' },
            { id: 'PAID', label: 'Đã thu đủ' },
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

      {/* Bảng danh sách hóa đơn */}
      <div className="glass-panel table-responsive" style={{ padding: '1.5rem' }}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: '2.5rem', color: '#64748b' }}>Đang tải danh sách hóa đơn...</div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
            <DollarSign size={32} style={{ margin: '0 auto 0.5rem auto', color: '#94a3b8' }} />
            Chưa có hóa đơn nào phù hợp. Khi bác sĩ bấm Kết Thúc Bệnh Án, hóa đơn sẽ tự động xuất hiện tại đây.
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #cbd5e1', color: '#475569' }}>
                <th style={{ padding: '0.75rem 0.9rem' }}>Mã Hóa Đơn</th>
                <th style={{ padding: '0.75rem 0.9rem' }}>Bệnh Nhân</th>
                <th style={{ padding: '0.75rem 0.9rem' }}>Nội Dung Điều Trị</th>
                <th style={{ padding: '0.75rem 0.9rem' }}>Tổng Tiền / Đã Thu</th>
                <th style={{ padding: '0.75rem 0.9rem' }}>Trạng Thái</th>
                <th style={{ padding: '0.75rem 0.9rem', textAlign: 'right' }}>Thao Tác</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((inv) => {
                const meta = STATUS_META[inv.status] || STATUS_META.PENDING;
                const remaining = Math.max(0, Number(inv.total_amount || 0) - Number(inv.paid_amount || 0));
                return (
                  <tr key={inv.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '0.9rem', fontWeight: 800, color: '#0d9488', whiteSpace: 'nowrap' }}>
                      {inv.invoice_number}
                      <div style={{ fontSize: '0.74rem', fontWeight: 500, color: '#64748b' }}>
                        {String(inv.created_at || '').slice(0, 16)}
                      </div>
                    </td>
                    <td style={{ padding: '0.9rem' }}>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>{inv.patient_name}</div>
                      <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
                        {inv.patient_code} • {inv.patient_phone}
                      </div>
                    </td>
                    <td style={{ padding: '0.9rem', color: '#475569' }}>
                      {Array.isArray(inv.items) && inv.items.length > 0
                        ? inv.items.map((it: any) => it.description).join(', ')
                        : inv.diagnosis || 'Khám & điều trị nha khoa'}
                    </td>
                    <td style={{ padding: '0.9rem', whiteSpace: 'nowrap' }}>
                      <div style={{ fontWeight: 800, color: '#0f172a' }}>{formatCurrencyVND(inv.total_amount)}</div>
                      <div style={{ fontSize: '0.76rem', color: remaining > 0 ? '#d97706' : '#10b981', fontWeight: 600 }}>
                        {remaining > 0 ? `Còn lại: ${formatCurrencyVND(remaining)}` : 'Đã thu đủ'}
                      </div>
                    </td>
                    <td style={{ padding: '0.9rem' }}>
                      <span className={`badge ${meta.badge}`}>{meta.label}</span>
                    </td>
                    <td style={{ padding: '0.9rem', textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.4rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          onClick={() => openInvoiceDetail(inv)}
                          className="btn btn-primary"
                          style={{ padding: '0.35rem 0.7rem', fontSize: '0.78rem' }}
                        >
                          <QrCode size={14} /> {remaining > 0 ? 'QR & Thu Tiền' : 'Xem Chi Tiết'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResendEmail(inv.id)}
                          disabled={sendingEmailId === inv.id}
                          className="btn btn-secondary"
                          style={{ padding: '0.35rem 0.65rem', fontSize: '0.78rem' }}
                          title="Gửi hóa đơn kèm ảnh VietQR tới Gmail bệnh nhân"
                        >
                          <Mail size={14} /> {sendingEmailId === inv.id ? 'Đang gửi...' : 'Gửi Gmail'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal chi tiết hóa đơn + Ảnh VietQR + Thu tiền */}
      {selectedInvoice && (
        <div className="modal-overlay">
          <div className="glass-panel modal-card" style={{ maxWidth: '720px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.75rem' }}>
              <div>
                <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                  Hóa Đơn {selectedInvoice.invoice_number}
                </h2>
                <div style={{ fontSize: '0.82rem', color: '#64748b' }}>
                  {selectedInvoice.patient_name} ({selectedInvoice.patient_code}) • {selectedInvoice.patient_phone}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={20} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-6" style={{ alignItems: 'start' }}>
              {/* Cột trái: Chi tiết dịch vụ & form thu tiền */}
              <div>
                <h4 style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.6rem' }}>
                  Chi tiết dịch vụ / thủ thuật
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', marginBottom: '1rem', fontSize: '0.84rem' }}>
                  {(selectedInvoice.items || []).map((it: any) => (
                    <div
                      key={it.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: '0.5rem',
                        padding: '0.55rem 0.75rem',
                        background: '#f8fafc',
                        borderRadius: '6px',
                        border: '1px solid #e2e8f0',
                      }}
                    >
                      <span>
                        {it.description}
                        {it.tooth_code ? ` (R${it.tooth_code})` : ''} × {it.quantity}
                      </span>
                      <strong style={{ color: '#0d9488' }}>{formatCurrencyVND(it.total_amount)}</strong>
                    </div>
                  ))}
                </div>

                <div style={{ fontSize: '0.88rem', lineHeight: 1.8, borderTop: '1px solid #e2e8f0', paddingTop: '0.65rem', marginBottom: '1rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Tổng cộng:</span>
                    <strong>{formatCurrencyVND(selectedInvoice.total_amount)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Đã thanh toán:</span>
                    <strong style={{ color: '#10b981' }}>{formatCurrencyVND(selectedInvoice.paid_amount)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.98rem' }}>
                    <span>Còn phải thu:</span>
                    <strong style={{ color: '#d97706' }}>
                      {formatCurrencyVND(
                        Math.max(0, Number(selectedInvoice.total_amount || 0) - Number(selectedInvoice.paid_amount || 0))
                      )}
                    </strong>
                  </div>
                </div>

                {selectedInvoice.status !== 'PAID' && selectedInvoice.status !== 'CANCELLED' && (
                  <form onSubmit={handleRecordPayment} style={{ background: '#f8fafc', padding: '0.9rem', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                    <h4 style={{ fontSize: '0.88rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.65rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <CreditCard size={15} color="#0d9488" /> Xác Nhận Thu Tiền ({user?.roleName || user?.role})
                    </h4>
                    <div className="form-group" style={{ marginBottom: '0.65rem' }}>
                      <label className="form-label" style={{ fontSize: '0.78rem' }}>Số tiền thu (VNĐ)</label>
                      <input
                        type="number"
                        min={1}
                        className="form-input"
                        value={payAmount}
                        onChange={(e) => setPayAmount(Number(e.target.value))}
                        required
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3" style={{ marginBottom: '0.75rem' }}>
                      <div>
                        <label className="form-label" style={{ fontSize: '0.78rem' }}>Phương thức</label>
                        <select
                          className="form-select"
                          value={payMethod}
                          onChange={(e) => setPayMethod(e.target.value as any)}
                        >
                          <option value="TRANSFER">Chuyển khoản VietQR</option>
                          <option value="CASH">Tiền mặt tại quầy</option>
                          <option value="CARD">Quẹt thẻ POS</option>
                          <option value="INSURANCE">Bảo hiểm</option>
                        </select>
                      </div>
                      <div>
                        <label className="form-label" style={{ fontSize: '0.78rem' }}>Mã giao dịch (nếu có)</label>
                        <input
                          className="form-input"
                          placeholder="FT..."
                          value={payRefCode}
                          onChange={(e) => setPayRefCode(e.target.value)}
                        />
                      </div>
                    </div>
                    <button type="submit" disabled={submitting} className="btn btn-primary" style={{ width: '100%' }}>
                      <CheckCircle2 size={15} /> {submitting ? 'Đang xử lý...' : 'Xác Nhận Đã Thanh Toán'}
                    </button>
                  </form>
                )}
              </div>

              {/* Cột phải: Mã VietQR quét thanh toán */}
              <div style={{ textAlign: 'center', background: '#f0fdfa', border: '1.5px dashed #0d9488', borderRadius: '12px', padding: '1.25rem' }}>
                <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#0f766e', marginBottom: '0.4rem' }}>
                  MÃ VIETQR THANH TOÁN PHÒNG KHÁM
                </div>
                <p style={{ fontSize: '0.78rem', color: '#475569', marginBottom: '0.75rem' }}>
                  Nội dung CK: <strong>{selectedInvoice.invoice_number}</strong>
                </p>
                <img
                  src="/images/payment-qr.png"
                  alt="VietQR Napas 247 SmileCare"
                  style={{ width: '220px', maxWidth: '100%', borderRadius: '10px', border: '1px solid #cbd5e1', background: '#fff', padding: '6px', margin: '0 auto' }}
                />
                <button
                  type="button"
                  onClick={() => handleResendEmail(selectedInvoice.id)}
                  disabled={sendingEmailId === selectedInvoice.id}
                  className="btn btn-secondary"
                  style={{ width: '100%', marginTop: '0.9rem', fontSize: '0.82rem' }}
                >
                  <Mail size={15} /> {sendingEmailId === selectedInvoice.id ? 'Đang gửi email...' : 'Gửi Hóa Đơn + QR Về Gmail Bệnh Nhân'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
