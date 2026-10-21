import React from 'react';
import { ShieldCheck, Clock, User, AlertCircle } from 'lucide-react';

export const AdminAuditLogsPage: React.FC = () => {
  const logs = [
    {
      id: 1,
      time: '2026-10-20 10:45:12',
      user: 'Lê Minh Tuấn (Admin)',
      action: 'INVITE_USER',
      entity: 'users',
      details: 'Gửi lời mời kích hoạt tài khoản bác sĩ mới: BS-05 (tien.dentist@smilecare.vn)',
      ip: '192.168.1.10',
    },
    {
      id: 2,
      time: '2026-10-20 09:32:05',
      user: 'Trần Thị Thu Thảo (Lễ tân)',
      action: 'CHECK_IN',
      entity: 'queue_entries',
      details: 'Tiếp nhận bệnh nhân Hoàng Minh Tuấn vào hàng chờ (Số thứ tự #1)',
      ip: '192.168.1.25',
    },
    {
      id: 3,
      time: '2026-10-20 09:15:30',
      user: 'ThS. BS. Nguyễn Hoàng Nam',
      action: 'UPDATE_ODONTOGRAM',
      entity: 'odontograms',
      details: 'Cập nhật tình trạng răng số 36 thành CARIES (Sâu răng ngà sâu)',
      ip: '192.168.1.30',
    },
    {
      id: 4,
      time: '2026-10-19 16:20:44',
      user: 'Lê Minh Tuấn (Admin)',
      action: 'UPDATE_SERVICE',
      entity: 'services',
      details: 'Cập nhật thời lượng dịch vụ Cấy Ghép Implant từ 60p lên 90p',
      ip: '192.168.1.10',
    },
  ];

  return (
    <div>
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>
          Nhật Ký Thao Tác Hệ Thống (Audit Trail)
        </h1>
        <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
          Ghi nhận toàn bộ các thao tác nghiệp vụ nhạy cảm, thay đổi bệnh án và phân quyền
        </p>
      </div>

      <div className="glass-panel" style={{ padding: '1.75rem' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #cbd5e1', color: '#475569' }}>
              <th style={{ padding: '0.75rem 1rem' }}>Thời Gian</th>
              <th style={{ padding: '0.75rem 1rem' }}>Người Thực Hiện</th>
              <th style={{ padding: '0.75rem 1rem' }}>Hành Động</th>
              <th style={{ padding: '0.75rem 1rem' }}>Đối Tượng</th>
              <th style={{ padding: '0.75rem 1rem' }}>Chi Tiết Nội Dung</th>
              <th style={{ padding: '0.75rem 1rem' }}>IP</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '1rem', color: '#64748b', whiteSpace: 'nowrap' }}>{log.time}</td>
                <td style={{ padding: '1rem', fontWeight: 700, color: '#0f172a' }}>{log.user}</td>
                <td style={{ padding: '1rem' }}><span className="badge badge-info">{log.action}</span></td>
                <td style={{ padding: '1rem', color: '#0d9488', fontWeight: 600 }}>{log.entity}</td>
                <td style={{ padding: '1rem', color: '#334155' }}>{log.details}</td>
                <td style={{ padding: '1rem', color: '#94a3b8', fontSize: '0.8rem' }}>{log.ip}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
