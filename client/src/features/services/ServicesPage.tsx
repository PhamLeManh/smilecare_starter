import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Search, ShieldCheck, Clock, AlertCircle } from 'lucide-react';
import { apiRequest } from '../../services/api';

interface ServiceItem {
  id: number;
  name: string;
  category: string;
  description?: string | null;
  price: number | string;
  duration_minutes: number;
  warranty_months?: number | null;
}

export const ServicesPage: React.FC = () => {
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');

  useEffect(() => {
    const fetchServices = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiRequest<any>('/services?limit=100');
        const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        setServices(list);
      } catch (err: any) {
        setError(err?.message || 'Không thể tải danh mục dịch vụ từ hệ thống');
        setServices([]);
      } finally {
        setLoading(false);
      }
    };
    fetchServices();
  }, []);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(services.map((s) => s.category).filter(Boolean)));
    return ['ALL', ...unique];
  }, [services]);

  const filteredServices = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return services.filter((s) => {
      const matchCategory = selectedCategory === 'ALL' || s.category === selectedCategory;
      if (!matchCategory) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        (s.description && s.description.toLowerCase().includes(q))
      );
    });
  }, [services, searchTerm, selectedCategory]);

  const groupedCategories = useMemo(() => {
    const map = new Map<string, ServiceItem[]>();
    for (const s of filteredServices) {
      const key = s.category || 'Dịch vụ khác';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(s);
    }
    return Array.from(map.entries()).map(([name, items]) => ({ name, services: items }));
  }, [filteredServices]);

  const formatPrice = (price: number | string) => {
    const num = Number(price);
    if (!Number.isFinite(num) || num <= 0) return 'Miễn phí';
    return `${num.toLocaleString('vi-VN')} đ`;
  };

  return (
    <div className="container" style={{ padding: '3.5rem 1.5rem' }}>
      <div style={{ textAlign: 'center', maxWidth: '720px', margin: '0 auto 2.5rem auto' }}>
        <h1 style={{ fontSize: '2.25rem', fontWeight: 800, color: '#0f172a' }}>Danh Mục Dịch Vụ &amp; Bảng Giá Niêm Yết</h1>
        <p style={{ color: '#64748b', marginTop: '0.5rem', lineHeight: 1.6 }}>
          Đồng bộ trực tiếp với hệ thống đặt lịch và xuất hóa đơn của SmileCare. Thời lượng hiển thị dùng để chia khung giờ trống chính xác.
        </p>
      </div>

      {/* Bộ lọc tìm kiếm & nhóm chuyên khoa */}
      <div className="glass-panel" style={{ padding: '1.1rem 1.35rem', marginBottom: '2rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div style={{ position: 'relative', maxWidth: '460px' }}>
          <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)' }} />
          <input
            type="text"
            className="form-input"
            style={{ paddingLeft: '2.4rem' }}
            placeholder="Tìm dịch vụ (VD: Implant, cạo vôi, niềng răng...)"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className="btn"
                style={{
                  padding: '0.4rem 0.9rem',
                  fontSize: '0.84rem',
                  background: active ? '#0d9488' : '#f8fafc',
                  color: active ? '#ffffff' : '#475569',
                  border: `1px solid ${active ? '#0d9488' : '#cbd5e1'}`,
                }}
              >
                {cat === 'ALL' ? `Tất cả (${services.length})` : cat}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>Đang tải danh mục dịch vụ...</div>
      ) : error ? (
        <div className="glass-panel" style={{ padding: '2rem', textAlign: 'center', color: '#dc2626' }}>
          <AlertCircle size={24} style={{ margin: '0 auto 0.5rem auto' }} />
          <div>{error}</div>
        </div>
      ) : groupedCategories.length === 0 ? (
        <div className="glass-panel" style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
          Không tìm thấy dịch vụ nào phù hợp với từ khóa hiện tại.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          {groupedCategories.map((cat) => (
            <div key={cat.name} className="glass-panel" style={{ padding: '2rem' }}>
              <h2 style={{ fontSize: '1.3rem', fontWeight: 700, color: '#0d9488', marginBottom: '1.25rem', borderBottom: '2px solid #ccfbf1', paddingBottom: '0.5rem' }}>
                {cat.name}
              </h2>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.925rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #cbd5e1', color: '#475569' }}>
                      <th style={{ padding: '0.75rem 1rem' }}>Tên Dịch Vụ</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Thời Lượng</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Chi Phí Niêm Yết</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Mô Tả &amp; Bảo Hành</th>
                      <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cat.services.map((item) => (
                      <tr key={item.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '1rem', fontWeight: 700, color: '#0f172a' }}>{item.name}</td>
                        <td style={{ padding: '1rem', color: '#64748b', whiteSpace: 'nowrap' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                            <Clock size={14} color="#0d9488" /> {item.duration_minutes} phút
                          </span>
                        </td>
                        <td style={{ padding: '1rem', fontWeight: 800, color: '#0d9488', whiteSpace: 'nowrap' }}>
                          {formatPrice(item.price)}
                        </td>
                        <td style={{ padding: '1rem', color: '#64748b', fontSize: '0.85rem' }}>
                          <div>{item.description || 'Thực hiện theo quy trình chuẩn nha khoa SmileCare'}</div>
                          {item.warranty_months != null && item.warranty_months > 0 && (
                            <span className="badge badge-success" style={{ marginTop: '0.35rem', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                              <ShieldCheck size={12} /> Bảo hành {item.warranty_months} tháng
                            </span>
                          )}
                        </td>
                        <td style={{ padding: '1rem', textAlign: 'right' }}>
                          <Link
                            to={`/booking?serviceId=${item.id}`}
                            className="btn btn-outline"
                            style={{ padding: '0.4rem 0.85rem', fontSize: '0.82rem' }}
                          >
                            <Calendar size={14} /> Đặt Lịch
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
