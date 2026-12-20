import React, { useState, useEffect } from 'react';
import { ShieldCheck, Clock, User, AlertCircle, FileX } from 'lucide-react';
import { apiRequest } from '../../services/api';

export const AdminAuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<any[]>([]);

  useEffect(() => {
    // If backend has audit logs endpoint
    apiRequest<any[]>('/audit-logs')
      .then((data) => setLogs(Array.isArray(data) ? data : []))
      .catch(() => setLogs([]));
  }, []);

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

      <div className="glass-panel table-responsive" style={{ padding: '1.5rem' }}>
        {logs.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3.5rem 1rem', color: '#64748b' }}>
            <FileX size={32} style={{ margin: '0 auto 0.75rem auto', color: '#94a3b8' }} />
            Chưa có thao tác bảo mật nào được ghi nhận trong nhật ký kiểm toán.
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #cbd5e1', color: '#475569' }}>
                <th style={{ padding: '0.75rem 1rem' }}>Thời Gian</th>
                <th style={{ padding: '0.75rem 1rem' }}>Người Thực Hiện</th>
                <th style={{ padding: '0.75rem 1rem' }}>Hành Động</th>
                <th style={{ padding: '0.75rem 1rem' }}>Đối Tượng</th>
                <th style={{ padding: '0.75rem 1rem' }}>Chi Tiết Thao Tác</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '0.85rem 1rem', color: '#64748b' }}>{log.time || log.created_at}</td>
                  <td style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#0f172a' }}>{log.user_name || log.user}</td>
                  <td style={{ padding: '0.85rem 1rem' }}>
                    <span className="badge badge-info">{log.action}</span>
                  </td>
                  <td style={{ padding: '0.85rem 1rem', color: '#475569' }}>{log.entity}</td>
                  <td style={{ padding: '0.85rem 1rem', color: '#0f172a' }}>{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
