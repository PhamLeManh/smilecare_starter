import React from 'react';
import { BarChart3, TrendingUp, DollarSign, Calendar, Download } from 'lucide-react';

export const AdminReportsPage: React.FC = () => {
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>
            Báo Cáo Doanh Thu & Lịch Khám Toàn Viện
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
            Tổng hợp dữ liệu khám, chi phí điều trị, khoản thu thực tế và công nợ theo kỳ
          </p>
        </div>

        <button className="btn btn-primary">
          <Download size={16} /> Xuất Báo Cáo Excel / PDF
        </button>
      </div>

      <div className="grid grid-cols-3 gap-6" style={{ marginBottom: '2rem' }}>
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div style={{ fontSize: '0.85rem', color: '#64748b' }}>Tổng doanh thu thực tế</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0d9488', margin: '0.25rem 0' }}>
            485.200.000 đ
          </div>
          <div style={{ fontSize: '0.8rem', color: '#10b981' }}>Đã thu đủ 94%</div>
        </div>
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div style={{ fontSize: '0.85rem', color: '#64748b' }}>Công nợ phác đồ niềng răng</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#f59e0b', margin: '0.25rem 0' }}>
            42.800.000 đ
          </div>
          <div style={{ fontSize: '0.8rem', color: '#64748b' }}>Thu theo tiến độ từng buổi</div>
        </div>
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div style={{ fontSize: '0.85rem', color: '#64748b' }}>Tổng ca hoàn thành</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0284c7', margin: '0.25rem 0' }}>
            342 ca
          </div>
          <div style={{ fontSize: '0.8rem', color: '#10b981' }}>Tỷ lệ hài lòng 98.4%</div>
        </div>
      </div>

      <div className="glass-panel" style={{ padding: '1.75rem' }}>
        <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a', marginBottom: '1.25rem' }}>
          Bảng Thống Kê Theo Chuyên Khoa Điều Trị
        </h2>

        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #cbd5e1', color: '#475569' }}>
              <th style={{ padding: '0.75rem 1rem' }}>Chuyên Khoa</th>
              <th style={{ padding: '0.75rem 1rem' }}>Số Lượt Điều Trị</th>
              <th style={{ padding: '0.75rem 1rem' }}>Doanh Số</th>
              <th style={{ padding: '0.75rem 1rem' }}>Tỷ Trọng</th>
              <th style={{ padding: '0.75rem 1rem' }}>Tỷ Lệ Tái Khám</th>
            </tr>
          </thead>
          <tbody>
            {[
              { name: 'Chỉnh nha & Niềng răng', cases: 95, rev: '198.000.000 đ', share: '40.8%', returnRate: '98%' },
              { name: 'Cấy ghép Implant', cases: 28, rev: '145.000.000 đ', share: '29.9%', returnRate: '100%' },
              { name: 'Răng sứ thẩm mỹ', cases: 46, rev: '82.000.000 đ', share: '16.9%', returnRate: '92%' },
              { name: 'Tiểu phẫu răng khôn', cases: 54, rev: '38.500.000 đ', share: '7.9%', returnRate: '96%' },
              { name: 'Nha khoa tổng quát', cases: 119, rev: '21.700.000 đ', share: '4.5%', returnRate: '85%' },
            ].map((row, idx) => (
              <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '1rem', fontWeight: 700, color: '#0f172a' }}>{row.name}</td>
                <td style={{ padding: '1rem' }}>{row.cases} ca</td>
                <td style={{ padding: '1rem', fontWeight: 700, color: '#0d9488' }}>{row.rev}</td>
                <td style={{ padding: '1rem' }}><span className="badge badge-info">{row.share}</span></td>
                <td style={{ padding: '1rem', fontWeight: 600, color: '#10b981' }}>{row.returnRate}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
