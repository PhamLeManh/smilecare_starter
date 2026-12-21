import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../hooks/useAuth';
import {
  FileText,
  DollarSign,
  Activity,
  FileX,
  HeartHandshake,
  Pill,
  CheckCircle2,
  Clock,
  RefreshCw,
} from 'lucide-react';
import { apiRequest } from '../../services/api';
import { formatCurrencyVND, getConditionMeta } from '../treatments/clinicalConstants';

export const MyRecordsPage: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'encounters' | 'plans' | 'odontogram' | 'invoices'>('encounters');
  const [encounters, setEncounters] = useState<any[]>([]);
  const [treatmentPlans, setTreatmentPlans] = useState<any[]>([]);
  const [teeth, setTeeth] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [reportingInvoiceId, setReportingInvoiceId] = useState<number | null>(null);
  const [transferRefs, setTransferRefs] = useState<Record<number, string>>({});
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchMyRecords = useCallback(async () => {
    setLoading(true);
    try {
      const [encRes, planRes, odoRes, invRes] = await Promise.allSettled([
        apiRequest<any>('/encounters/my?limit=50'),
        apiRequest<any>('/treatment-plans/my'),
        apiRequest<any>('/odontograms/my'),
        apiRequest<any>('/invoices/my?limit=50'),
      ]);

      if (encRes.status === 'fulfilled') {
        const list = Array.isArray(encRes.value?.data) ? encRes.value.data : Array.isArray(encRes.value) ? encRes.value : [];
        setEncounters(list);
      } else {
        setEncounters([]);
      }

      if (planRes.status === 'fulfilled') {
        setTreatmentPlans(Array.isArray(planRes.value) ? planRes.value : planRes.value?.data || []);
      } else {
        setTreatmentPlans([]);
      }

      if (odoRes.status === 'fulfilled') {
        setTeeth((odoRes.value?.latestTeeth || []).filter((t: any) => t.condition_code !== 'HEALTHY'));
      } else {
        setTeeth([]);
      }

      if (invRes.status === 'fulfilled') {
        const list = Array.isArray(invRes.value?.data) ? invRes.value.data : Array.isArray(invRes.value) ? invRes.value : [];
        setInvoices(list);
      } else {
        setInvoices([]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMyRecords();
  }, [fetchMyRecords]);

  const handleReportTransfer = async (invoiceId: number) => {
    setReportingInvoiceId(invoiceId);
    try {
      await apiRequest(`/invoices/${invoiceId}/report-transfer`, {
        method: 'POST',
        body: JSON.stringify({ referenceCode: transferRefs[invoiceId] || undefined }),
      });
      await fetchMyRecords();
      setBanner({
        type: 'success',
        text: 'Đã gửi thông báo chuyển khoản! Lễ tân sẽ kiểm tra giao dịch và xác nhận Đã thanh toán ngay.',
      });
      setTimeout(() => setBanner(null), 5000);
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Không thể gửi thông báo chuyển khoản' });
      setTimeout(() => setBanner(null), 4000);
    } finally {
      setReportingInvoiceId(null);
    }
  };

  return (
    <div className="container" style={{ padding: '3.5rem 1.5rem', maxWidth: '1000px' }}>
      <div style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h1 style={{ fontSize: '1.85rem', fontWeight: 800, color: '#0f172a' }}>Hồ Sơ Y Tế &amp; Hóa Đơn Của Tôi</h1>
            <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
              Mã bệnh nhân: <strong style={{ color: '#0d9488' }}>{user?.patient?.patient_code || 'Chưa cấp'}</strong> • Bệnh nhân: <strong>{user?.fullName || 'Bệnh nhân'}</strong>
            </p>
          </div>
          <button type="button" onClick={fetchMyRecords} className="btn btn-secondary" style={{ fontSize: '0.85rem' }}>
            <RefreshCw size={15} /> Làm Mới
          </button>
        </div>

        {banner && (
          <div
            style={{
              marginTop: '1rem',
              padding: '0.85rem 1rem',
              borderRadius: '8px',
              background: banner.type === 'success' ? '#ecfdf5' : '#fef2f2',
              color: banner.type === 'success' ? '#065f46' : '#991b1b',
              border: `1px solid ${banner.type === 'success' ? '#a7f3d0' : '#fecaca'}`,
              fontSize: '0.88rem',
              fontWeight: 600,
            }}
          >
            {banner.text}
          </div>
        )}

        <div style={{ display: 'flex', gap: '0.6rem', marginTop: '1.5rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.75rem', flexWrap: 'wrap' }}>
          {[
            { id: 'encounters', label: `Bệnh Án & Đơn Thuốc (${encounters.length})`, icon: <FileText size={16} /> },
            { id: 'plans', label: `Phác Đồ Điều Trị (${treatmentPlans.length})`, icon: <HeartHandshake size={16} /> },
            { id: 'odontogram', label: `Sơ Đồ Răng FDI (${teeth.length})`, icon: <Activity size={16} /> },
            { id: 'invoices', label: `Hóa Đơn (${invoices.length})`, icon: <DollarSign size={16} /> },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className="btn"
              style={{
                background: activeTab === tab.id ? '#0d9488' : '#f1f5f9',
                color: activeTab === tab.id ? '#fff' : '#475569',
                padding: '0.5rem 1rem',
                fontSize: '0.88rem',
              }}
            >
              {tab.icon} {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>Đang tải dữ liệu hồ sơ y tế...</div>
      ) : activeTab === 'encounters' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {encounters.length === 0 ? (
            <div className="glass-panel" style={{ textAlign: 'center', padding: '4rem 2rem' }}>
              <FileX size={36} style={{ margin: '0 auto 1rem auto', color: '#94a3b8' }} />
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.5rem' }}>
                Chưa có bệnh án khám điều trị
              </h3>
              <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
                Khi bác sĩ mở bệnh án, ghi nhận chẩn đoán và kê đơn thuốc, thông tin chi tiết sẽ hiển thị tại đây.
              </p>
            </div>
          ) : (
            encounters.map((enc) => (
              <div key={enc.id} className="glass-panel" style={{ padding: '1.75rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div>
                    <strong style={{ fontSize: '1.1rem', color: '#0f172a' }}>
                      {enc.service_name || 'Phiên Khám Nha Khoa'} (Bệnh án #{enc.id})
                    </strong>
                    <div style={{ fontSize: '0.82rem', color: '#64748b' }}>
                      Ngày khám: {String(enc.started_at || enc.appointment_date || '').slice(0, 10)} • Bác sĩ: {enc.dentist_name}
                    </div>
                  </div>
                  <span className={enc.status === 'COMPLETED' ? 'badge badge-success' : 'badge badge-warning'}>
                    {enc.status === 'COMPLETED' ? 'Đã hoàn thành' : 'Đang điều trị'}
                  </span>
                </div>

                <div style={{ display: 'grid', gap: '0.65rem', fontSize: '0.9rem', color: '#334155', marginBottom: '1rem' }}>
                  {enc.chief_complaint && (
                    <div><strong>Triệu chứng / Lý do khám:</strong> {enc.chief_complaint}</div>
                  )}
                  <div>
                    <strong>Chẩn đoán xác định:</strong>{' '}
                    <span style={{ color: '#0f172a', fontWeight: 600 }}>{enc.diagnosis || 'Đang cập nhật'}</span>
                  </div>
                  {enc.clinical_notes && (
                    <div><strong>Ghi chú lâm sàng:</strong> {enc.clinical_notes}</div>
                  )}
                  {enc.next_appointment_note && (
                    <div style={{ color: '#0d9488', fontWeight: 600 }}>
                      Dặn dò tái khám: {enc.next_appointment_note}
                    </div>
                  )}
                </div>

                {Array.isArray(enc.treatments) && enc.treatments.length > 0 && (
                  <div style={{ marginBottom: '1rem', padding: '0.85rem', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                    <strong style={{ fontSize: '0.85rem', color: '#0f172a', display: 'block', marginBottom: '0.5rem' }}>
                      Thủ thuật đã thực hiện:
                    </strong>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.84rem' }}>
                      {enc.treatments.map((t: any) => (
                        <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>
                            • {t.procedure_name}
                            {t.tooth_code ? ` (Răng ${t.tooth_code}${t.tooth_surface ? ` - ${t.tooth_surface}` : ''})` : ''}
                          </span>
                          <strong style={{ color: '#0d9488' }}>{formatCurrencyVND(t.total_amount)}</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {Array.isArray(enc.prescriptions) && enc.prescriptions.length > 0 && (
                  <div style={{ padding: '0.85rem', background: '#f0fdfa', borderRadius: '8px', border: '1px solid #ccfbf1' }}>
                    <strong style={{ fontSize: '0.85rem', color: '#0f766e', display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.5rem' }}>
                      <Pill size={15} /> Đơn thuốc:
                    </strong>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.84rem', color: '#134e4a' }}>
                      {enc.prescriptions.map((rx: any, idx: number) => (
                        <div key={rx.id}>
                          {idx + 1}. <strong>{rx.medication_name}</strong> ({rx.dosage}) — {rx.frequency}, dùng trong {rx.duration}
                          {rx.instructions ? ` (${rx.instructions})` : ''}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      ) : activeTab === 'plans' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {treatmentPlans.length === 0 ? (
            <div className="glass-panel" style={{ textAlign: 'center', padding: '4rem 2rem' }}>
              <HeartHandshake size={36} style={{ margin: '0 auto 1rem auto', color: '#94a3b8' }} />
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.5rem' }}>
                Chưa có phác đồ điều trị nhiều buổi
              </h3>
              <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
                Khi bác sĩ lập lộ trình điều trị nhiều buổi (Niềng răng, Implant, Điều trị tủy...), tiến độ từng buổi sẽ hiển thị tại đây.
              </p>
            </div>
          ) : (
            treatmentPlans.map((plan) => (
              <div key={plan.id} className="glass-panel" style={{ padding: '1.75rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.85rem' }}>
                  <div>
                    <span className="badge badge-info">{plan.plan_code}</span>
                    <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', margin: '0.35rem 0' }}>{plan.title}</h3>
                    <div style={{ fontSize: '0.84rem', color: '#64748b' }}>
                      Bác sĩ phụ trách: <strong>{plan.dentist_name}</strong> • Dự toán: <strong style={{ color: '#0d9488' }}>{formatCurrencyVND(plan.total_estimated_cost)}</strong>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span className={plan.status === 'COMPLETED' ? 'badge badge-success' : 'badge badge-warning'}>
                      {plan.completedSessions}/{plan.totalSessions} buổi ({plan.progressPercent}%)
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                  {(plan.sessions || []).map((sess: any) => (
                    <div
                      key={sess.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '0.75rem 0.95rem',
                        borderRadius: '8px',
                        background: sess.status === 'COMPLETED' ? '#f0fdfa' : '#f8fafc',
                        border: '1px solid #e2e8f0',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        {sess.status === 'COMPLETED' ? <CheckCircle2 size={17} color="#0d9488" /> : <Clock size={17} color="#64748b" />}
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#0f172a' }}>
                            Buổi {sess.session_number}: {sess.title}
                            {sess.tooth_code ? ` (Răng ${sess.tooth_code})` : ''}
                          </div>
                          <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                            {sess.scheduled_date ? `Ngày hẹn: ${String(sess.scheduled_date).slice(0, 10)}` : 'Chưa chốt ngày'} • {formatCurrencyVND(sess.estimated_cost)}
                          </div>
                        </div>
                      </div>
                      <span className={sess.status === 'COMPLETED' ? 'badge badge-success' : sess.status === 'SCHEDULED' ? 'badge badge-info' : 'badge badge-neutral'}>
                        {sess.status === 'COMPLETED'
                          ? 'Đã xong'
                          : sess.status === 'SCHEDULED'
                          ? 'Đã hẹn lịch'
                          : sess.status === 'IN_PROGRESS'
                          ? 'Đang điều trị'
                          : sess.status === 'SKIPPED'
                          ? 'Bỏ qua'
                          : 'Chờ thực hiện'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      ) : activeTab === 'odontogram' ? (
        <div className="glass-panel" style={{ padding: '1.75rem' }}>
          <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a', marginBottom: '1rem' }}>
            Tình Trạng Răng FDI Đã Khám
          </h3>
          {teeth.length === 0 ? (
            <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
              Chưa có ghi nhận răng bệnh lý hoặc can thiệp nào trên sơ đồ răng FDI của bạn.
            </p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '0.75rem' }}>
              {teeth.map((t) => {
                const meta = getConditionMeta(t.condition_code);
                return (
                  <div
                    key={t.tooth_number}
                    style={{
                      padding: '0.9rem',
                      borderRadius: '8px',
                      border: '1px solid #e2e8f0',
                      background: '#f8fafc',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                      <strong style={{ fontSize: '1rem', color: '#0f172a' }}>Răng #{t.tooth_number}</strong>
                      <span
                        style={{
                          padding: '0.2rem 0.55rem',
                          borderRadius: '999px',
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          background: meta.bgSoft,
                          color: meta.textColor,
                          border: '1px solid #cbd5e1',
                        }}
                      >
                        {meta.label.split(' (')[0]}
                      </span>
                    </div>
                    {t.tooth_surface && (
                      <div style={{ fontSize: '0.78rem', color: '#475569' }}>Mặt răng: <strong>{t.tooth_surface}</strong></div>
                    )}
                    {t.notes && (
                      <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.25rem' }}>{t.notes}</div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {invoices.length === 0 ? (
            <div className="glass-panel" style={{ textAlign: 'center', padding: '4rem 2rem' }}>
              <DollarSign size={36} style={{ margin: '0 auto 1rem auto', color: '#94a3b8' }} />
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.5rem' }}>
                Chưa có hóa đơn nào
              </h3>
              <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
                Các khoản chi phí điều trị và phiếu thu điện tử sẽ được hiển thị tại đây.
              </p>
            </div>
          ) : (
            invoices.map((inv) => {
              const remaining = Math.max(0, Number(inv.total_amount || 0) - Number(inv.paid_amount || 0));
              const isPaid = inv.status === 'PAID' || remaining <= 0;
              return (
                <div key={inv.id} className="glass-panel" style={{ padding: '1.5rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.85rem', marginBottom: '1rem' }}>
                    <div>
                      <strong style={{ fontSize: '1.1rem', color: '#0f172a' }}>{inv.invoice_number}</strong>
                      <div style={{ fontSize: '0.82rem', color: '#64748b' }}>
                        Ngày lập: {String(inv.created_at || '').slice(0, 10)}
                        {inv.dentist_name ? ` • Bác sĩ: ${inv.dentist_name}` : ''}
                      </div>
                    </div>
                    <span
                      className={
                        inv.status === 'PAID'
                          ? 'badge badge-success'
                          : inv.status === 'PARTIAL'
                          ? 'badge badge-warning'
                          : inv.status === 'CANCELLED'
                          ? 'badge badge-danger'
                          : 'badge badge-warning'
                      }
                    >
                      {inv.status === 'PAID'
                        ? 'Đã thanh toán'
                        : inv.status === 'PARTIAL'
                        ? 'Thanh toán một phần'
                        : inv.status === 'CANCELLED'
                        ? 'Đã hủy'
                        : 'Chờ thanh toán'}
                    </span>
                  </div>

                  <div className={isPaid ? '' : 'grid grid-cols-2 gap-6'} style={{ alignItems: 'center' }}>
                    <div>
                      {inv.diagnosis && (
                        <div style={{ fontSize: '0.85rem', color: '#334155', marginBottom: '0.65rem' }}>
                          <strong>Chẩn đoán:</strong> {inv.diagnosis}
                        </div>
                      )}

                      {Array.isArray(inv.items) && inv.items.length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginBottom: '0.85rem' }}>
                          {inv.items.map((it: any) => (
                            <div
                              key={it.id}
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                gap: '0.5rem',
                                padding: '0.5rem 0.75rem',
                                borderRadius: '6px',
                                background: '#f8fafc',
                                border: '1px solid #e2e8f0',
                                fontSize: '0.84rem',
                              }}
                            >
                              <span>
                                {it.description}
                                {it.tooth_code ? ` (Răng ${it.tooth_code})` : ''} × {it.quantity}
                              </span>
                              <strong style={{ color: '#0d9488' }}>{formatCurrencyVND(it.total_amount)}</strong>
                            </div>
                          ))}
                        </div>
                      )}

                      <div style={{ fontSize: '0.88rem', lineHeight: 1.8 }}>
                        <div>
                          Tổng tiền hóa đơn: <strong style={{ color: '#0f172a' }}>{formatCurrencyVND(inv.total_amount)}</strong>
                        </div>
                        <div>
                          Đã thanh toán: <strong style={{ color: '#10b981' }}>{formatCurrencyVND(inv.paid_amount)}</strong>
                        </div>
                        {!isPaid && inv.status !== 'CANCELLED' && (
                          <div>
                            Số tiền cần thanh toán:{' '}
                            <strong style={{ color: '#d97706', fontSize: '1rem' }}>{formatCurrencyVND(remaining)}</strong>
                          </div>
                        )}
                      </div>
                    </div>

                    {!isPaid && inv.status !== 'CANCELLED' && (
                      <div style={{ textAlign: 'center', background: '#f0fdfa', border: '1.5px dashed #0d9488', borderRadius: '12px', padding: '1rem' }}>
                        <div style={{ fontSize: '0.86rem', fontWeight: 800, color: '#0f766e', marginBottom: '0.25rem' }}>
                          QUÉT MÃ VIETQR ĐỂ THANH TOÁN
                        </div>
                        <div style={{ fontSize: '0.78rem', color: '#475569', marginBottom: '0.65rem' }}>
                          Nội dung CK: <strong>{inv.invoice_number}</strong> • Số tiền: <strong style={{ color: '#0d9488' }}>{formatCurrencyVND(remaining)}</strong>
                        </div>
                        <img
                          src="/images/payment-qr.png"
                          alt={`Mã VietQR thanh toán hóa đơn ${inv.invoice_number}`}
                          style={{ width: '190px', maxWidth: '100%', borderRadius: '10px', border: '1px solid #cbd5e1', background: '#ffffff', padding: '6px', margin: '0 auto' }}
                        />
                        <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '0.5rem', marginBottom: '0.75rem' }}>
                          Hệ thống cũng đã gửi bản sao hóa đơn &amp; mã QR này về Gmail của bạn.
                        </div>

                        {inv.transfer_reported_at ? (
                          <div style={{ padding: '0.6rem 0.75rem', borderRadius: '8px', background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', fontSize: '0.78rem', fontWeight: 700 }}>
                            ⏳ Đã báo chuyển khoản lúc {String(inv.transfer_reported_at).slice(0, 16)}
                            {inv.transfer_reported_ref ? ` (${inv.transfer_reported_ref})` : ''} — Chờ lễ tân xác nhận nhận tiền
                          </div>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                            <input
                              type="text"
                              className="form-input"
                              style={{ fontSize: '0.78rem', padding: '0.45rem 0.65rem' }}
                              placeholder="Mã giao dịch / Ngân hàng CK (nếu có)"
                              value={transferRefs[inv.id] || ''}
                              onChange={(e) => setTransferRefs((prev) => ({ ...prev, [inv.id]: e.target.value }))}
                            />
                            <button
                              type="button"
                              onClick={() => handleReportTransfer(inv.id)}
                              disabled={reportingInvoiceId === inv.id}
                              className="btn btn-primary"
                              style={{ width: '100%', fontSize: '0.82rem', padding: '0.5rem 0.8rem' }}
                            >
                              <CheckCircle2 size={15} />
                              {reportingInvoiceId === inv.id ? 'Đang báo lễ tân...' : 'Tôi Đã Chuyển Khoản Xong'}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
