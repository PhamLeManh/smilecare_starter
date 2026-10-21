import React, { useState } from 'react';
import { DollarSign, Clock, Plus, Edit, CheckCircle2 } from 'lucide-react';

export const AdminServicesPage: React.FC = () => {
  const [services, setServices] = useState([
    { id: 1, code: 'DV-01', name: 'Khám Tổng Quát & Chụp Panorex', category: 'Khám & Chẩn đoán', duration: 30, price: '150.000 đ', isActive: true },
    { id: 2, code: 'DV-02', name: 'Cạo Vôi Răng Siêu Âm & Đánh Bóng', category: 'Điều trị tổng quát', duration: 30, price: '250.000 đ', isActive: true },
    { id: 3, code: 'DV-03', name: 'Trám Răng Thẩm Mỹ Composite', category: 'Điều trị tổng quát', duration: 45, price: '400.000 đ', isActive: true },
    { id: 4, code: 'DV-04', name: 'Tẩy Trắng Răng Laser Whitening', category: 'Nha khoa thẩm mỹ', duration: 45, price: '1.800.000 đ', isActive: true },
    { id: 5, code: 'DV-05', name: 'Nhổ Răng Khôn Không Đau Piezotome', category: 'Tiểu phẫu', duration: 45, price: '1.500.000 đ', isActive: true },
    { id: 6, code: 'DV-06', name: 'Cấy Ghép Trụ Implant Straumann', category: 'Implant', duration: 90, price: '28.000.000 đ', isActive: true },
    { id: 7, code: 'DV-07', name: 'Gắn Mắc Cài Niềng Răng Tự Buộc', category: 'Chỉnh nha', duration: 60, price: '32.000.000 đ', isActive: true },
  ]);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>
            Quản Lý Danh Mục Dịch Vụ & Thời Lượng Điều Trị
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
            Thời lượng (phút) được hệ thống sử dụng tự động để chia khung giờ trống và chống trùng lịch
          </p>
        </div>

        <button className="btn btn-primary">
          <Plus size={16} /> Thêm Dịch Vụ Mới
        </button>
      </div>

      <div className="glass-panel" style={{ padding: '1.75rem' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #cbd5e1', color: '#475569' }}>
              <th style={{ padding: '0.75rem 1rem' }}>Mã DV</th>
              <th style={{ padding: '0.75rem 1rem' }}>Tên Dịch Vụ</th>
              <th style={{ padding: '0.75rem 1rem' }}>Nhóm Chuyên Khoa</th>
              <th style={{ padding: '0.75rem 1rem' }}>Thời Lượng Khám</th>
              <th style={{ padding: '0.75rem 1rem' }}>Đơn Giá Niêm Yết</th>
              <th style={{ padding: '0.75rem 1rem' }}>Trạng Thái</th>
            </tr>
          </thead>
          <tbody>
            {services.map((item) => (
              <tr key={item.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '1rem', fontWeight: 800, color: '#0f172a' }}>{item.code}</td>
                <td style={{ padding: '1rem', fontWeight: 700, color: '#0f172a' }}>{item.name}</td>
                <td style={{ padding: '1rem' }}><span className="badge badge-info">{item.category}</span></td>
                <td style={{ padding: '1rem', fontWeight: 600, color: '#0d9488' }}>
                  <Clock size={14} style={{ display: 'inline', marginRight: '4px' }} />
                  {item.duration} phút
                </td>
                <td style={{ padding: '1rem', fontWeight: 700, color: '#0f172a' }}>{item.price}</td>
                <td style={{ padding: '1rem' }}>
                  <span className="badge badge-success">Đang phục vụ</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
