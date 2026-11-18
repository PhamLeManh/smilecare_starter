import React, { useState, useEffect } from 'react';
import { Download, CalendarX } from 'lucide-react';
import { apiRequest } from '../../services/api';

export const AdminReportsPage: React.FC = () => {
  const [totalAppointments, setTotalAppointments] = useState(0);

  useEffect(() => {
    apiRequest<any>('/appointments')
      .then((res) => {
        const list = Array.isArray(res?.data?.data)
          ? res.data.data
          : Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res)
          ? res
          : [];
        setTotalAppointments(list.length);
      })
      .catch(() => setTotalAppointments(0));
  }, []);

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
            0 đ
          </div>
          <div style={{ fontSize: '0.8rem', color: '#64748b' }}>Cập nhật theo hóa đơn phát sinh</div>
        </div>
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div style={{ fontSize: '0.85rem', color: '#64748b' }}>Công nợ điều trị</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#f59e0b', margin: '0.25rem 0' }}>
            0 đ
          </div>
          <div style={{ fontSize: '0.8rem', color: '#64748b' }}>Thu theo tiến độ điều trị</div>
        </div>
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div style={{ fontSize: '0.85rem', color: '#64748b' }}>Tổng ca hoàn thành</div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0284c7', margin: '0.25rem 0' }}>
            {totalAppointments} ca
          </div>
          <div style={{ fontSize: '0.8rem', color: '#64748b' }}>Lượt khám ghi nhận trên hệ thống</div>
        </div>
      </div>

      <div className="glass-panel" style={{ padding: '1.75rem' }}>
        <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a', marginBottom: '1.25rem' }}>
          Bảng Thống Kê Theo Chuyên Khoa Điều Trị
        </h2>

        <div style={{ padding: '3rem 1rem', textAlign: 'center', color: '#64748b' }}>
          <CalendarX size={32} style={{ margin: '0 auto 0.75rem auto', color: '#94a3b8' }} />
          Chưa có phát sinh dữ liệu điều trị thực tế để tổng hợp báo cáo.
        </div>
      </div>
    </div>
  );
};
