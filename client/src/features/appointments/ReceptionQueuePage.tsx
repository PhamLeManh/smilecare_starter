import React, { useState, useEffect } from 'react';
import { apiRequest } from '../../services/api';
import {
  Clock,
  UserCheck,
  Megaphone,
  UserX,
  Play,
  CheckCircle2,
  RefreshCw,
  PlusCircle,
} from 'lucide-react';

interface QueueItem {
  id: number;
  queue_number: number;
  status: 'WAITING' | 'CALLED' | 'SERVING' | 'SKIPPED' | 'COMPLETED';
  room_number?: string;
  patient_name: string;
  patient_code: string;
  dentist_name: string;
  service_name: string;
  waiting_minutes: number;
  check_in_time: string;
}

export const ReceptionQueuePage: React.FC = () => {
  const [queueList, setQueueList] = useState<QueueItem[]>([
    {
      id: 1,
      queue_number: 1,
      status: 'SERVING',
      room_number: 'Phòng 201',
      patient_name: 'Hoàng Minh Tuấn',
      patient_code: 'BN-2026-0042',
      dentist_name: 'ThS. BS. Nguyễn Hoàng Nam',
      service_name: 'Cấy ghép Implant',
      waiting_minutes: 25,
      check_in_time: '09:00',
    },
    {
      id: 2,
      queue_number: 2,
      status: 'CALLED',
      room_number: 'Phòng 202',
      patient_name: 'Đỗ Thùy Trang',
      patient_code: 'BN-2026-0089',
      dentist_name: 'BS. CKI. Lê Thị Mai Phương',
      service_name: 'Lấy dấu răng sứ Emax',
      waiting_minutes: 18,
      check_in_time: '09:15',
    },
    {
      id: 3,
      queue_number: 3,
      status: 'WAITING',
      room_number: 'Phòng 103',
      patient_name: 'Phạm Thành Long',
      patient_code: 'BN-2026-0112',
      dentist_name: 'ThS. BS. Trần Quốc Dũng',
      service_name: 'Khám răng khôn đau nhức',
      waiting_minutes: 8,
      check_in_time: '09:30',
    },
    {
      id: 4,
      queue_number: 4,
      status: 'WAITING',
      room_number: 'Chưa chỉ định',
      patient_name: 'Vũ Ngọc Hân',
      patient_code: 'BN-2026-0115',
      dentist_name: 'BS. Đặng Hồng Phúc',
      service_name: 'Cạo vôi răng & Đánh bóng',
      waiting_minutes: 4,
      check_in_time: '09:35',
    },
  ]);

  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [showCheckInModal, setShowCheckInModal] = useState(false);
  const [newPatientName, setNewPatientName] = useState('');
  const [newPatientPhone, setNewPatientPhone] = useState('');
  const [selectedDoctor, setSelectedDoctor] = useState('ThS. BS. Nguyễn Hoàng Nam');
  const [selectedRoom, setSelectedRoom] = useState('Phòng 201');
  const [message, setMessage] = useState<string | null>(null);

  const fetchQueue = async () => {
    try {
      const res = await apiRequest<any>('/queue/today');
      if (res && Array.isArray(res.queue)) {
        setQueueList(res.queue);
      }
    } catch {
      // Giữ mock list nếu backend chưa sẵn sàng
    }
  };

  useEffect(() => {
    fetchQueue();
  }, []);

  const handleCall = async (id: number, room: string) => {
    try {
      await apiRequest(`/queue/${id}/call`, {
        method: 'PATCH',
        body: JSON.stringify({ roomNumber: room }),
      });
    } catch {}

    setQueueList((prev) =>
      prev.map((q) => (q.id === id ? { ...q, status: 'CALLED', room_number: room } : q))
    );
    setMessage(`Đã phát loa gọi số #${id} vào ${room}`);
  };

  const handleStartServing = async (id: number) => {
    try {
      await apiRequest(`/queue/${id}/start-service`, { method: 'PATCH' });
    } catch {}

    setQueueList((prev) =>
      prev.map((q) => (q.id === id ? { ...q, status: 'SERVING' } : q))
    );
    setMessage(`Đã chuyển số #${id} sang trạng thái ĐANG KHÁM`);
  };

  const handleComplete = async (id: number) => {
    try {
      await apiRequest(`/queue/${id}/complete`, { method: 'PATCH' });
    } catch {}

    setQueueList((prev) =>
      prev.map((q) => (q.id === id ? { ...q, status: 'COMPLETED' } : q))
    );
    setMessage(`Đã hoàn tất khám cho số #${id}`);
  };

  const handleSkip = async (id: number) => {
    try {
      await apiRequest(`/queue/${id}/skip`, { method: 'PATCH' });
    } catch {}

    setQueueList((prev) =>
      prev.map((q) => (q.id === id ? { ...q, status: 'SKIPPED' } : q))
    );
    setMessage(`Đã đánh dấu vắng mặt cho số #${id}`);
  };

  const handleCreateCheckIn = (e: React.FormEvent) => {
    e.preventDefault();
    const nextNumber = queueList.length + 1;
    const newItem: QueueItem = {
      id: nextNumber,
      queue_number: nextNumber,
      status: 'WAITING',
      room_number: selectedRoom,
      patient_name: newPatientName,
      patient_code: `BN-2026-0${nextNumber}0`,
      dentist_name: selectedDoctor,
      service_name: 'Khám trực tiếp tại quầy',
      waiting_minutes: 0,
      check_in_time: new Date().toLocaleTimeString().slice(0, 5),
    };

    setQueueList([...queueList, newItem]);
    setShowCheckInModal(false);
    setNewPatientName('');
    setNewPatientPhone('');
    setMessage(`Đã cấp số thứ tự #${nextNumber} cho bệnh nhân ${newItem.patient_name}`);
  };

  const filteredQueue = queueList.filter((item) => {
    if (filterStatus === 'ALL') return true;
    return item.status === filterStatus;
  });

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' }}>
            Bảng Hàng Chờ Khám Trực Tiếp Hôm Nay
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
            Điều phối bệnh nhân vào phòng khám, gọi loa và theo dõi thời gian chờ thực tế
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button onClick={() => setShowCheckInModal(true)} className="btn btn-primary">
            <PlusCircle size={16} /> Cấp Số Khám Tại Quầy
          </button>
          <button onClick={fetchQueue} className="btn btn-secondary">
            <RefreshCw size={16} /> Làm Mới
          </button>
        </div>
      </div>

      {message && (
        <div style={{ padding: '0.85rem 1rem', background: '#ecfdf5', color: '#065f46', borderRadius: '8px', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <CheckCircle2 size={18} /> {message}
        </div>
      )}

      {/* Filter Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem' }}>
        {['ALL', 'WAITING', 'CALLED', 'SERVING', 'COMPLETED', 'SKIPPED'].map((st) => (
          <button
            key={st}
            onClick={() => setFilterStatus(st)}
            className="btn"
            style={{
              padding: '0.4rem 0.85rem',
              fontSize: '0.825rem',
              background: filterStatus === st ? '#0284c7' : '#ffffff',
              color: filterStatus === st ? '#ffffff' : '#64748b',
              border: '1px solid #cbd5e1',
            }}
          >
            {st === 'ALL' ? 'Tất cả' : st === 'WAITING' ? 'Đang chờ' : st === 'CALLED' ? 'Đang gọi' : st === 'SERVING' ? 'Đang khám' : st === 'COMPLETED' ? 'Đã xong' : 'Bỏ qua'}
          </button>
        ))}
      </div>

      {/* Live Table */}
      <div className="glass-panel" style={{ padding: '1.5rem' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #cbd5e1', color: '#475569' }}>
              <th style={{ padding: '0.75rem 1rem' }}>STT</th>
              <th style={{ padding: '0.75rem 1rem' }}>Bệnh Nhân</th>
              <th style={{ padding: '0.75rem 1rem' }}>Dịch Vụ / Bác Sĩ</th>
              <th style={{ padding: '0.75rem 1rem' }}>Phòng</th>
              <th style={{ padding: '0.75rem 1rem' }}>Chờ (Phút)</th>
              <th style={{ padding: '0.75rem 1rem' }}>Trạng Thái</th>
              <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Thao Tác Điều Phối</th>
            </tr>
          </thead>
          <tbody>
            {filteredQueue.map((item) => (
              <tr key={item.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '1rem', fontWeight: 800, fontSize: '1.25rem', color: '#0284c7' }}>
                  #{item.queue_number}
                </td>
                <td style={{ padding: '1rem' }}>
                  <div style={{ fontWeight: 700, color: '#0f172a' }}>{item.patient_name}</div>
                  <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{item.patient_code}</div>
                </td>
                <td style={{ padding: '1rem' }}>
                  <div style={{ color: '#0f172a' }}>{item.service_name}</div>
                  <div style={{ fontSize: '0.78rem', color: '#0d9488', fontWeight: 600 }}>{item.dentist_name}</div>
                </td>
                <td style={{ padding: '1rem', fontWeight: 600, color: '#475569' }}>
                  {item.room_number || 'Chờ phân phòng'}
                </td>
                <td style={{ padding: '1rem' }}>
                  <span style={{ fontWeight: 700, color: item.waiting_minutes > 15 ? '#ef4444' : '#10b981' }}>
                    {item.waiting_minutes}p
                  </span>
                </td>
                <td style={{ padding: '1rem' }}>
                  {item.status === 'SERVING' && <span className="badge badge-info">Đang khám</span>}
                  {item.status === 'CALLED' && <span className="badge badge-warning">Đang gọi</span>}
                  {item.status === 'WAITING' && <span className="badge badge-neutral">Đang chờ</span>}
                  {item.status === 'COMPLETED' && <span className="badge badge-success">Đã hoàn thành</span>}
                  {item.status === 'SKIPPED' && <span className="badge badge-danger">Vắng mặt</span>}
                </td>
                <td style={{ padding: '1rem', textAlign: 'right' }}>
                  <div style={{ display: 'inline-flex', gap: '0.4rem' }}>
                    {item.status === 'WAITING' && (
                      <button
                        onClick={() => handleCall(item.id, item.room_number || 'Phòng 201')}
                        className="btn btn-primary"
                        style={{ padding: '0.35rem 0.65rem', fontSize: '0.8rem' }}
                      >
                        <Megaphone size={14} /> Gọi Vào
                      </button>
                    )}
                    {item.status === 'CALLED' && (
                      <button
                        onClick={() => handleStartServing(item.id)}
                        className="btn btn-primary"
                        style={{ padding: '0.35rem 0.65rem', fontSize: '0.8rem', background: '#0d9488' }}
                      >
                        <Play size={14} /> Bắt Đầu Khám
                      </button>
                    )}
                    {item.status === 'SERVING' && (
                      <button
                        onClick={() => handleComplete(item.id)}
                        className="btn btn-primary"
                        style={{ padding: '0.35rem 0.65rem', fontSize: '0.8rem', background: '#10b981' }}
                      >
                        <CheckCircle2 size={14} /> Hoàn Tất
                      </button>
                    )}
                    {(item.status === 'WAITING' || item.status === 'CALLED') && (
                      <button
                        onClick={() => handleSkip(item.id)}
                        className="btn btn-secondary"
                        style={{ padding: '0.35rem 0.65rem', fontSize: '0.8rem', color: '#ef4444' }}
                      >
                        <UserX size={14} /> Bỏ Qua
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Check-In Modal */}
      {showCheckInModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div className="glass-panel" style={{ width: '480px', padding: '2rem', background: '#fff' }}>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '1.25rem', color: '#0f172a' }}>
              Tiếp Nhận & Cấp Số Thứ Tự Tại Quầy
            </h3>

            <form onSubmit={handleCreateCheckIn}>
              <div className="form-group">
                <label className="form-label">Họ tên bệnh nhân *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="VD: Lê Thị Mai"
                  value={newPatientName}
                  onChange={(e) => setNewPatientName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Số điện thoại *</label>
                <input
                  type="tel"
                  className="form-input"
                  placeholder="090..."
                  value={newPatientPhone}
                  onChange={(e) => setNewPatientPhone(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Bác sĩ chỉ định / trực:</label>
                <select
                  className="form-select"
                  value={selectedDoctor}
                  onChange={(e) => setSelectedDoctor(e.target.value)}
                >
                  <option value="ThS. BS. Nguyễn Hoàng Nam">ThS. BS. Nguyễn Hoàng Nam (Chỉnh nha & Implant)</option>
                  <option value="BS. CKI. Lê Thị Mai Phương">BS. CKI. Lê Thị Mai Phương (Thẩm mỹ Răng sứ)</option>
                  <option value="ThS. BS. Trần Quốc Dũng">ThS. BS. Trần Quốc Dũng (Tiểu phẫu Răng khôn)</option>
                  <option value="BS. Đặng Hồng Phúc">BS. Đặng Hồng Phúc (Khám tổng quát)</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Phòng khám:</label>
                <select
                  className="form-select"
                  value={selectedRoom}
                  onChange={(e) => setSelectedRoom(e.target.value)}
                >
                  <option value="Phòng 201">Phòng 201 (Ghế 1 & 2)</option>
                  <option value="Phòng 202">Phòng 202 (Ghế 3)</option>
                  <option value="Phòng 103">Phòng 103 (Phòng tiểu phẫu Piezotome)</option>
                  <option value="Phòng 102">Phòng 102 (Ghế tổng quát)</option>
                </select>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
                <button type="button" onClick={() => setShowCheckInModal(false)} className="btn btn-secondary">
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary">
                  Cấp Số Vào Hàng Chờ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
