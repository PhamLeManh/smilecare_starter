import React, { useState } from 'react';
import { HeartHandshake, CheckCircle2, Clock, Calendar, Plus, ChevronRight } from 'lucide-react';

export const DentistTreatmentPlansPage: React.FC = () => {
  const [plans, setPlans] = useState<any[]>([]);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>
            Kế Hoạch Điều Trị Nhiều Buổi (Treatment Plans)
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
            Thiết lập lộ trình điều trị nhiều giai đoạn cho các ca Chỉnh nha, Implant, Phục hình toàn hàm
          </p>
        </div>

        <button className="btn btn-primary">
          <Plus size={16} /> Lập Phác Đồ Mới Cho Bệnh Nhân
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
        {plans.length === 0 ? (
          <div className="glass-panel" style={{ padding: '3.5rem 2rem', textAlign: 'center', color: '#64748b' }}>
            <HeartHandshake size={36} style={{ margin: '0 auto 1rem auto', color: '#94a3b8' }} />
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.5rem' }}>
              Chưa có phác đồ điều trị nào
            </h3>
            <p style={{ fontSize: '0.9rem' }}>
              Bác sĩ có thể bấm &quot;Lập Phác Đồ Mới Cho Bệnh Nhân&quot; để thiết lập kế hoạch nhiều giai đoạn.
            </p>
          </div>
        ) : (
          plans.map((plan) => (
          <div key={plan.id} className="glass-panel" style={{ padding: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.25rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '1rem' }}>
              <div>
                <span className="badge badge-info" style={{ marginBottom: '0.4rem' }}>{plan.code}</span>
                <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0f172a' }}>{plan.title}</h2>
                <div style={{ fontSize: '0.875rem', color: '#64748b', marginTop: '0.2rem' }}>
                  Bệnh nhân: <strong style={{ color: '#0f172a' }}>{plan.patientName}</strong> ({plan.patientCode}) • Dự toán: <strong style={{ color: '#0d9488' }}>{plan.estimatedCost}</strong>
                </div>
              </div>

              <div style={{ textAlign: 'right' }}>
                <span className="badge badge-warning">Đang điều trị ({plan.completedSessions}/{plan.totalSessions} buổi)</span>
                <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.4rem' }}>
                  Tiến độ: {Math.round((plan.completedSessions / plan.totalSessions) * 100)}%
                </div>
              </div>
            </div>

            {/* Sessions Timeline */}
            <div>
              <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#475569', marginBottom: '1rem' }}>
                Lộ Trình Các Buổi Điều Trị & Lịch Tái Khám:
              </h3>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {plan.sessions?.map((sess: any) => (
                  <div
                    key={sess.session}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.85rem 1rem',
                      borderRadius: '8px',
                      background: sess.status === 'COMPLETED' ? '#f0fdfa' : '#f8fafc',
                      border: sess.status === 'COMPLETED' ? '1px solid #ccfbf1' : '1px solid #e2e8f0',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <span
                        style={{
                          width: '28px',
                          height: '28px',
                          borderRadius: '50%',
                          background: sess.status === 'COMPLETED' ? '#0d9488' : '#e2e8f0',
                          color: sess.status === 'COMPLETED' ? '#ffffff' : '#64748b',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '0.8rem',
                          fontWeight: 700,
                        }}
                      >
                        {sess.session}
                      </span>
                      <div>
                        <strong style={{ color: '#0f172a', fontSize: '0.925rem' }}>{sess.title}</strong>
                        <div style={{ fontSize: '0.78rem', color: '#64748b' }}>Ngày thực hiện / hẹn: {sess.date}</div>
                      </div>
                    </div>

                    <div>
                      {sess.status === 'COMPLETED' ? (
                        <span className="badge badge-success">Đã hoàn thành</span>
                      ) : (
                        <span className="badge badge-neutral">Đã lên lịch</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )))}
      </div>
    </div>
  );
};
