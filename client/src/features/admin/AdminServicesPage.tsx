import React, { useState, useEffect, useCallback } from 'react';
import { Clock, Plus, Pencil, EyeOff, Eye, X, Save, CheckCircle2, Search } from 'lucide-react';
import { apiRequest } from '../../services/api';

interface AdminServiceItem {
  id: number;
  name: string;
  category: string;
  description?: string | null;
  duration_minutes: number;
  price: number | string;
  warranty_months?: number | null;
  is_active: number;
}

export const AdminServicesPage: React.FC = () => {
  const [services, setServices] = useState<AdminServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState({
    name: '',
    category: 'Khám & Chẩn đoán',
    description: '',
    durationMinutes: '30',
    price: '200000',
    warrantyMonths: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const fetchServices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<any>('/services?limit=100');
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      setServices(list);
    } catch (err: any) {
      setError(err?.message || 'Không thể tải danh sách dịch vụ');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchServices();
  }, [fetchServices]);

  const showBanner = (msg: string) => {
    setBanner(msg);
    setTimeout(() => setBanner(null), 4000);
  };

  const openCreateModal = () => {
    setModalMode('create');
    setEditId(null);
    setForm({
      name: '',
      category: 'Khám & Chẩn đoán',
      description: '',
      durationMinutes: '30',
      price: '200000',
      warrantyMonths: '',
    });
    setFormError(null);
  };

  const openEditModal = (item: AdminServiceItem) => {
    setModalMode('edit');
    setEditId(item.id);
    setForm({
      name: item.name,
      category: item.category,
      description: item.description || '',
      durationMinutes: String(item.duration_minutes || 30),
      price: String(Number(item.price) || 0),
      warrantyMonths: item.warranty_months ? String(item.warranty_months) : '',
    });
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);

    const payload = {
      name: form.name.trim(),
      category: form.category.trim(),
      description: form.description.trim() || undefined,
      durationMinutes: Number(form.durationMinutes) || 30,
      price: Number(form.price) || 0,
      warrantyMonths: form.warrantyMonths ? Number(form.warrantyMonths) : undefined,
    };

    try {
      if (modalMode === 'create') {
        await apiRequest('/services', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showBanner(`Đã thêm dịch vụ "${payload.name}" thành công!`);
      } else if (modalMode === 'edit' && editId) {
        await apiRequest(`/services/${editId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        showBanner(`Đã cập nhật dịch vụ "${payload.name}"!`);
      }
      setModalMode(null);
      await fetchServices();
    } catch (err: any) {
      setFormError(err?.message || 'Không thể lưu dịch vụ');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (item: AdminServiceItem) => {
    try {
      if (item.is_active) {
        await apiRequest(`/services/${item.id}`, { method: 'DELETE' });
        showBanner(`Đã ẩn dịch vụ "${item.name}".`);
      } else {
        await apiRequest(`/services/${item.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ isActive: true }),
        });
        showBanner(`Đã kích hoạt lại dịch vụ "${item.name}".`);
      }
      await fetchServices();
    } catch (err: any) {
      alert('Lỗi: ' + (err?.message || 'Không thể thay đổi trạng thái dịch vụ'));
    }
  };

  const filtered = services.filter((s) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q);
  });

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>
            Quản Lý Danh Mục Dịch Vụ &amp; Thời Lượng Điều Trị
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
            Đồng bộ trực tiếp với bảng giá công khai và hệ thống chia khung giờ đặt lịch
          </p>
        </div>

        <button onClick={openCreateModal} className="btn btn-primary">
          <Plus size={16} /> Thêm Dịch Vụ Mới
        </button>
      </div>

      {banner && (
        <div style={{ padding: '0.85rem 1.25rem', background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', borderRadius: '10px', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600 }}>
          <CheckCircle2 size={18} /> {banner}
        </div>
      )}

      <div className="glass-panel" style={{ padding: '1rem 1.25rem', marginBottom: '1.25rem' }}>
        <div style={{ position: 'relative', maxWidth: '400px' }}>
          <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: '0.8rem', top: '50%', transform: 'translateY(-50%)' }} />
          <input
            type="text"
            className="form-input"
            style={{ paddingLeft: '2.3rem' }}
            placeholder="Tìm theo tên dịch vụ hoặc nhóm chuyên khoa..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="glass-panel" style={{ padding: '1.5rem', overflowX: 'auto' }}>
        {loading ? (
          <p style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>Đang tải danh mục dịch vụ...</p>
        ) : error ? (
          <p style={{ textAlign: 'center', padding: '2rem', color: '#ef4444' }}>{error}</p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #cbd5e1', color: '#475569' }}>
                <th style={{ padding: '0.75rem 1rem' }}>Mã DV</th>
                <th style={{ padding: '0.75rem 1rem' }}>Tên Dịch Vụ</th>
                <th style={{ padding: '0.75rem 1rem' }}>Nhóm Chuyên Khoa</th>
                <th style={{ padding: '0.75rem 1rem' }}>Thời Lượng Khám</th>
                <th style={{ padding: '0.75rem 1rem' }}>Đơn Giá Niêm Yết</th>
                <th style={{ padding: '0.75rem 1rem' }}>Trạng Thái</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>Thao Tác</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '1rem', fontWeight: 800, color: '#0f172a' }}>DV-{String(item.id).padStart(2, '0')}</td>
                  <td style={{ padding: '1rem' }}>
                    <div style={{ fontWeight: 700, color: '#0f172a' }}>{item.name}</div>
                    {item.description && (
                      <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.15rem' }}>{item.description}</div>
                    )}
                  </td>
                  <td style={{ padding: '1rem' }}><span className="badge badge-info">{item.category}</span></td>
                  <td style={{ padding: '1rem', fontWeight: 600, color: '#0d9488', whiteSpace: 'nowrap' }}>
                    <Clock size={14} style={{ display: 'inline', marginRight: '4px' }} />
                    {item.duration_minutes} phút
                  </td>
                  <td style={{ padding: '1rem', fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap' }}>
                    {Number(item.price) > 0 ? `${Number(item.price).toLocaleString('vi-VN')} đ` : 'Miễn phí'}
                  </td>
                  <td style={{ padding: '1rem' }}>
                    {item.is_active ? (
                      <span className="badge badge-success">Đang phục vụ</span>
                    ) : (
                      <span className="badge" style={{ background: '#f1f5f9', color: '#64748b' }}>Đang ẩn</span>
                    )}
                  </td>
                  <td style={{ padding: '1rem', textAlign: 'center' }}>
                    <div style={{ display: 'inline-flex', gap: '0.4rem' }}>
                      <button
                        onClick={() => openEditModal(item)}
                        title="Sửa dịch vụ"
                        style={{ background: '#eff6ff', border: 'none', borderRadius: '6px', padding: '6px 8px', cursor: 'pointer', color: '#3b82f6' }}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        onClick={() => handleToggleActive(item)}
                        title={item.is_active ? 'Ẩn dịch vụ' : 'Kích hoạt lại'}
                        style={{
                          background: item.is_active ? '#fff7ed' : '#ecfdf5',
                          border: 'none',
                          borderRadius: '6px',
                          padding: '6px 8px',
                          cursor: 'pointer',
                          color: item.is_active ? '#f97316' : '#10b981',
                        }}
                      >
                        {item.is_active ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {modalMode && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div className="glass-panel" style={{ width: '520px', padding: '2rem', background: '#fff', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>
                {modalMode === 'create' ? 'Thêm Dịch Vụ Mới' : 'Cập Nhật Dịch Vụ'}
              </h2>
              <button onClick={() => setModalMode(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}>
                <X size={20} />
              </button>
            </div>

            {formError && (
              <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: '6px', padding: '0.75rem', marginBottom: '1rem', color: '#dc2626', fontSize: '0.875rem' }}>
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Tên dịch vụ *</label>
                <input
                  type="text"
                  className="form-input"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="form-group">
                  <label className="form-label">Nhóm chuyên khoa *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="VD: Nha khoa thẩm mỹ"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Thời lượng (phút) *</label>
                  <input
                    type="number"
                    min={5}
                    max={300}
                    className="form-input"
                    value={form.durationMinutes}
                    onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="form-group">
                  <label className="form-label">Đơn giá (VNĐ) *</label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    className="form-input"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Bảo hành (tháng)</label>
                  <input
                    type="number"
                    min={0}
                    className="form-input"
                    placeholder="Tùy chọn"
                    value={form.warrantyMonths}
                    onChange={(e) => setForm({ ...form, warrantyMonths: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Mô tả chuyên môn</label>
                <textarea
                  className="form-input"
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.25rem' }}>
                <button type="button" onClick={() => setModalMode(null)} className="btn btn-secondary">Hủy</button>
                <button type="submit" disabled={submitting} className="btn btn-primary">
                  <Save size={15} /> {submitting ? 'Đang lưu...' : 'Lưu Dịch Vụ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
