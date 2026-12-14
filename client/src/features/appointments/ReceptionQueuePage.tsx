import React, { useState, useEffect, useCallback } from 'react';
import { apiRequest } from '../../services/api';
import { UserAvatar } from '../../components/UserAvatar';
import { addDaysLocal, getLocalDateString } from '../../utils/date';
import {
  Clock,
  Megaphone,
  UserX,
  Play,
  CheckCircle2,
  RefreshCw,
  PlusCircle,
  CalendarCheck,
  AlertCircle,
} from 'lucide-react';

interface QueueItem {
  id: number;
  queue_number: number;
  status: 'WAITING' | 'CALLED' | 'SERVING' | 'SKIPPED' | 'COMPLETED';
  room_number?: string;
  patient_name: string;
  patient_code: string;
  patient_avatar_url?: string | null;
  dentist_name: string;
  dentist_avatar_url?: string | null;
  service_name: string;
  waiting_minutes: number;
  check_in_time: string;
}

export const ReceptionQueuePage: React.FC = () => {
  const [queueList, setQueueList] = useState<QueueItem[]>([]);
  const [pendingAppointments, setPendingAppointments] = useState<any[]>([]);
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [showCheckInModal, setShowCheckInModal] = useState(false);
  const [newPatientName, setNewPatientName] = useState('');
  const [newPatientPhone, setNewPatientPhone] = useState('');
  const [availableDoctors, setAvailableDoctors] = useState<Array<{ id: number; full_name: string; specialty?: string; room_number?: string }>>([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');
  const [selectedRoom, setSelectedRoom] = useState('Phòng 201');
  const [submittingWalkIn, setSubmittingWalkIn] = useState(false);
  const [checkingInAptId, setCheckingInAptId] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchQueueAndAppointments = useCallback(async () => {
    const today = getLocalDateString();
    const endDate = addDaysLocal(30);

    try {
      const [queueRes, aptRes] = await Promise.allSettled([
        apiRequest<any>('/queue/today'),
        apiRequest<any>(`/appointments?startDate=${today}&endDate=${endDate}`),
      ]);

      if (queueRes.status === 'fulfilled' && queueRes.value && Array.isArray(queueRes.value.queue)) {
        setQueueList(queueRes.value.queue);
      } else {
        setQueueList([]);
      }

      if (aptRes.status === 'fulfilled' && aptRes.value) {
        const list = Array.isArray(aptRes.value?.data?.data)
          ? aptRes.value.data.data
          : Array.isArray(aptRes.value?.data)
          ? aptRes.value.data
          : Array.isArray(aptRes.value)
          ? aptRes.value
          : [];
        setPendingAppointments(list.filter((a: any) => a.status === 'CONFIRMED' || a.status === 'SCHEDULED'));
      } else {
        setPendingAppointments([]);
      }
    } catch {
      setQueueList([]);
    }
  }, []);

  useEffect(() => {
    fetchQueueAndAppointments();
    apiRequest<any>('/dentists')
      .then((res) => {
        const list = Array.isArray(res?.data?.data)
          ? res.data.data
          : Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res)
          ? res
          : [];
        setAvailableDoctors(list);
        if (list.length > 0) {
          setSelectedDoctorId(String(list[0].id));
          if (list[0].room_number) setSelectedRoom(list[0].room_number);
        }
      })
      .catch(() => setAvailableDoctors([]));
  }, [fetchQueueAndAppointments]);

  const showNotice = (text: string) => {
    setErrorMsg(null);
    setMessage(text);
    setTimeout(() => setMessage(null), 4000);
  };

  const handleCheckInAppointment = async (apt: any) => {
    setCheckingInAptId(apt.id);
    setErrorMsg(null);
    try {
      const res = await apiRequest<any>('/queue/check-in', {
        method: 'POST',
        body: JSON.stringify({
          appointmentId: apt.id,
          roomNumber: apt.room_number || selectedRoom,
        }),
      });
      showNotice(res?.message || `Đã check-in bệnh nhân ${apt.patient_name} vào hàng chờ!`);
      await fetchQueueAndAppointments();
    } catch (err: any) {
      setErrorMsg(err.message || 'Không thể check-in lịch hẹn này');
    } finally {
      setCheckingInAptId(null);
    }
  };

  const handleCall = async (item: QueueItem) => {
    setErrorMsg(null);
    try {
      const res = await apiRequest<any>(`/queue/${item.id}/call`, {
        method: 'PATCH',
        body: JSON.stringify({ roomNumber: item.room_number || selectedRoom }),
      });
      showNotice(res?.message || `Đã phát loa gọi số #${item.queue_number}`);
      await fetchQueueAndAppointments();
    } catch (err: any) {
      setErrorMsg(err.message || 'Không thể gọi bệnh nhân');
    }
  };

  const handleStartServing = async (item: QueueItem) => {
    setErrorMsg(null);
    try {
      const res = await apiRequest<any>(`/queue/${item.id}/start-service`, { method: 'PATCH' });
      showNotice(res?.message || `Đã chuyển số #${item.queue_number} sang ĐANG KHÁM`);
      await fetchQueueAndAppointments();
    } catch (err: any) {
      setErrorMsg(err.message || 'Không thể bắt đầu khám');
    }
  };

  const handleComplete = async (item: QueueItem) => {
    setErrorMsg(null);
    try {
      const res = await apiRequest<any>(`/queue/${item.id}/complete`, { method: 'PATCH' });
      showNotice(res?.message || `Đã hoàn tất khám cho số #${item.queue_number}`);
      await fetchQueueAndAppointments();
    } catch (err: any) {
      setErrorMsg(err.message || 'Không thể hoàn tất lượt khám');
    }
  };

  const handleSkip = async (item: QueueItem) => {
    setErrorMsg(null);
    try {
      const res = await apiRequest<any>(`/queue/${item.id}/skip`, { method: 'PATCH' });
      showNotice(res?.message || `Đã đánh dấu vắng mặt cho số #${item.queue_number}`);
      await fetchQueueAndAppointments();
    } catch (err: any) {
      setErrorMsg(err.message || 'Không thể bỏ qua lượt chờ');
    }
  };

  const handleCreateCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingWalkIn(true);
    setErrorMsg(null);
    try {
      const walkInRes = await apiRequest<any>('/patients/walk-in', {
        method: 'POST',
        body: JSON.stringify({
          fullName: newPatientName.trim(),
          phone: newPatientPhone.trim(),
          gender: 'OTHER',
        }),
      });

      const patientId = walkInRes?.id || walkInRes?.patient?.id;
      if (!patientId) {
        throw new Error('Không lấy được ID hồ sơ bệnh nhân vừa tạo');
      }

      const checkInRes = await apiRequest<any>('/queue/check-in', {
        method: 'POST',
        body: JSON.stringify({
          patientId,
          dentistId: selectedDoctorId ? Number(selectedDoctorId) : undefined,
          roomNumber: selectedRoom,
        }),
      });

      setShowCheckInModal(false);
      setNewPatientName('');
      setNewPatientPhone('');
      showNotice(checkInRes?.message || `Đã cấp số thứ tự vào hàng chờ thành công!`);
      await fetchQueueAndAppointments();
    } catch (err: any) {
      setErrorMsg(err.message || 'Không thể cấp số khám tại quầy');
    } finally {
      setSubmittingWalkIn(false);
    }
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
            Tiếp nhận bệnh nhân đã đặt lịch online vào hàng chờ, gọi loa và điều phối phòng khám
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button onClick={() => setShowCheckInModal(true)} className="btn btn-primary">
            <PlusCircle size={16} /> Cấp Số Khám Tại Quầy
          </button>
          <button onClick={fetchQueueAndAppointments} className="btn btn-secondary">
            <RefreshCw size={16} /> Làm Mới
          </button>
        </div>
      </div>

      {message && (
        <div style={{ padding: '0.85rem 1rem', background: '#ecfdf5', color: '#065f46', borderRadius: '8px', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600 }}>
          <CheckCircle2 size={18} /> {message}
        </div>
      )}

      {errorMsg && (
        <div style={{ padding: '0.85rem 1rem', background: '#fef2f2', color: '#dc2626', borderRadius: '8px', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600 }}>
          <AlertCircle size={18} /> {errorMsg}
        </div>
      )}

      {/* Lịch hẹn bệnh nhân đã đặt đang chờ Check-in */}
      {pendingAppointments.length > 0 && (
        <div className="glass-panel" style={{ padding: '1.35rem 1.5rem', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.9rem' }}>
            <CalendarCheck size={18} color="#0284c7" />
            <h2 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>
              Lịch Hẹn Đã Đặt Chờ Check-In ({pendingAppointments.length})
            </h2>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: '0.75rem' }}>
            {pendingAppointments.map((apt) => (
              <div
                key={apt.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  padding: '0.8rem 1rem',
                  borderRadius: '10px',
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
                  <UserAvatar name={apt.patient_name} src={apt.patient_avatar_url} size={36} fontSize="0.82rem" />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.9rem' }}>{apt.patient_name}</div>
                    <div style={{ fontSize: '0.76rem', color: '#0284c7', fontWeight: 600 }}>
                      {String(apt.appointment_date).slice(0, 10)} • {apt.start_time?.slice(0, 5)}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
                      BS: {apt.dentist_name} • {apt.service_name}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => handleCheckInAppointment(apt)}
                  disabled={checkingInAptId === apt.id}
                  className="btn btn-primary"
                  style={{ padding: '0.4rem 0.75rem', fontSize: '0.8rem', flexShrink: 0 }}
                >
                  {checkingInAptId === apt.id ? 'Đang xử lý...' : 'Check-in'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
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
      <div className="glass-panel" style={{ padding: '1.5rem', overflowX: 'auto' }}>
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
            {filteredQueue.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', padding: '3.5rem 1rem', color: '#64748b' }}>
                  <Clock size={28} style={{ margin: '0 auto 0.75rem auto', color: '#94a3b8', display: 'block' }} />
                  Hiện tại hàng chờ trống. Hãy bấm Check-in cho lịch hẹn ở trên hoặc cấp số tại quầy.
                </td>
              </tr>
            ) : (
              filteredQueue.map((item) => (
                <tr key={item.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '1rem', fontWeight: 800, fontSize: '1.25rem', color: '#0284c7' }}>
                    #{item.queue_number}
                  </td>
                  <td style={{ padding: '1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <UserAvatar name={item.patient_name} src={item.patient_avatar_url} size={34} fontSize="0.8rem" />
                      <div>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>{item.patient_name}</div>
                        <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{item.patient_code}</div>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '1rem' }}>
                    <div style={{ color: '#0f172a' }}>{item.service_name || 'Khám theo yêu cầu'}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.2rem' }}>
                      {item.dentist_name && (
                        <>
                          <UserAvatar name={item.dentist_name} src={item.dentist_avatar_url} size={22} fontSize="0.68rem" />
                          <span style={{ fontSize: '0.78rem', color: '#0d9488', fontWeight: 600 }}>{item.dentist_name}</span>
                        </>
                      )}
                    </div>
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
                          onClick={() => handleCall(item)}
                          className="btn btn-primary"
                          style={{ padding: '0.35rem 0.65rem', fontSize: '0.8rem' }}
                        >
                          <Megaphone size={14} /> Gọi Vào
                        </button>
                      )}
                      {item.status === 'CALLED' && (
                        <button
                          onClick={() => handleStartServing(item)}
                          className="btn btn-primary"
                          style={{ padding: '0.35rem 0.65rem', fontSize: '0.8rem', background: '#0d9488' }}
                        >
                          <Play size={14} /> Bắt Đầu Khám
                        </button>
                      )}
                      {item.status === 'SERVING' && (
                        <button
                          onClick={() => handleComplete(item)}
                          className="btn btn-primary"
                          style={{ padding: '0.35rem 0.65rem', fontSize: '0.8rem', background: '#10b981' }}
                        >
                          <CheckCircle2 size={14} /> Hoàn Tất
                        </button>
                      )}
                      {(item.status === 'WAITING' || item.status === 'CALLED') && (
                        <button
                          onClick={() => handleSkip(item)}
                          className="btn btn-secondary"
                          style={{ padding: '0.35rem 0.65rem', fontSize: '0.8rem', color: '#ef4444' }}
                        >
                          <UserX size={14} /> Bỏ Qua
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Check-In Modal */}
      {showCheckInModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div className="glass-panel" style={{ width: '480px', padding: '2rem', background: '#fff' }}>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '1.25rem', color: '#0f172a' }}>
              Tiếp Nhận &amp; Cấp Số Thứ Tự Tại Quầy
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
                  placeholder="0901234567"
                  value={newPatientPhone}
                  onChange={(e) => setNewPatientPhone(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Bác sĩ chỉ định / trực:</label>
                <select
                  className="form-select"
                  value={selectedDoctorId}
                  onChange={(e) => setSelectedDoctorId(e.target.value)}
                >
                  {availableDoctors.length === 0 ? (
                    <option value="">Chưa có bác sĩ nào (Vui lòng tạo ở Admin)</option>
                  ) : (
                    availableDoctors.map((doc) => (
                      <option key={doc.id} value={String(doc.id)}>
                        {doc.full_name} ({doc.specialty || 'Nha khoa tổng quát'})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Phòng khám:</label>
                <select
                  className="form-select"
                  value={selectedRoom}
                  onChange={(e) => setSelectedRoom(e.target.value)}
                >
                  <option value="Phòng 201">Phòng 201 (Ghế 1 &amp; 2)</option>
                  <option value="Phòng 202">Phòng 202 (Ghế 3)</option>
                  <option value="Phòng 103">Phòng 103 (Phòng tiểu phẫu Piezotome)</option>
                  <option value="Phòng 102">Phòng 102 (Ghế tổng quát)</option>
                </select>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
                <button type="button" onClick={() => setShowCheckInModal(false)} className="btn btn-secondary">
                  Hủy
                </button>
                <button type="submit" disabled={submittingWalkIn} className="btn btn-primary">
                  {submittingWalkIn ? 'Đang cấp số...' : 'Cấp Số Vào Hàng Chờ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
