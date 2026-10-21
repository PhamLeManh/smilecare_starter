import React from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Sparkles,
  ShieldCheck,
  Award,
  Clock,
  ArrowRight,
  Star,
  CheckCircle,
  PhoneCall,
  Activity,
} from 'lucide-react';

export const HomePage: React.FC = () => {
  return (
    <div>
      {/* Hero Section */}
      <section
        style={{
          background: 'linear-gradient(135deg, #f0fdfa 0%, #e0f2fe 50%, #ffffff 100%)',
          padding: '4.5rem 0',
          position: 'relative',
          overflow: 'hidden',
          borderBottom: '1px solid #e2e8f0',
        }}
      >
        <div className="container">
          <div style={{ maxWidth: '780px' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                background: '#ffffff',
                border: '1px solid #ccfbf1',
                padding: '0.35rem 0.85rem',
                borderRadius: '9999px',
                fontSize: '0.85rem',
                color: '#0f766e',
                fontWeight: 700,
                marginBottom: '1.25rem',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <Sparkles size={16} color="#0d9488" />
              NHA KHOA KỸ THUẬT SỐ CHUẨN Y KHOA QUỐC TẾ
            </div>

            <h1
              style={{
                fontSize: '2.85rem',
                fontWeight: 800,
                color: '#0f172a',
                lineHeight: 1.2,
                letterSpacing: '-0.03em',
                marginBottom: '1.25rem',
              }}
            >
              Nụ Cười Rạng Rỡ <br />
              <span style={{ color: '#0d9488' }}>Khởi Đầu Sự Tự Tin Của Bạn</span>
            </h1>

            <p style={{ fontSize: '1.125rem', color: '#475569', lineHeight: 1.7, marginBottom: '2rem' }}>
              Trải nghiệm điều trị nha khoa êm ái, chính xác với công nghệ quét 3D iTero Lumina, cấy ghép Implant cá nhân hóa và phác đồ điều trị minh bạch trên nền tảng kỹ thuật số SmileCare.
            </p>

            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
              <Link to="/booking" className="btn btn-primary" style={{ padding: '0.85rem 1.75rem', fontSize: '1rem' }}>
                <Calendar size={18} /> Đặt Lịch Khám Ngay
              </Link>
              <Link to="/services" className="btn btn-secondary" style={{ padding: '0.85rem 1.5rem', fontSize: '1rem' }}>
                Bảng Giá & Dịch Vụ <ArrowRight size={18} />
              </Link>
            </div>

            {/* Micro stats */}
            <div style={{ display: 'flex', gap: '2rem', marginTop: '3rem', paddingTop: '1.5rem', borderTop: '1px solid #cbd5e1' }}>
              <div>
                <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0d9488' }}>15,000+</div>
                <div style={{ fontSize: '0.85rem', color: '#64748b' }}>Bệnh nhân hài lòng</div>
              </div>
              <div>
                <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0d9488' }}>25+</div>
                <div style={{ fontSize: '0.85rem', color: '#64748b' }}>Bác sĩ chuyên khoa sâu</div>
              </div>
              <div>
                <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0d9488' }}>100%</div>
                <div style={{ fontSize: '0.85rem', color: '#64748b' }}>Vô trùng chuẩn Châu Âu</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4 Core Pillars */}
      <section style={{ padding: '4rem 0', backgroundColor: '#ffffff' }}>
        <div className="container">
          <div className="grid grid-cols-4 gap-6">
            <div className="glass-panel" style={{ padding: '1.75rem' }}>
              <div style={{ width: '44px', height: '44px', borderRadius: '10px', background: '#f0fdfa', color: '#0d9488', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem' }}>
                <Sparkles size={22} />
              </div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.5rem' }}>Công Nghệ Scan 3D</h3>
              <p style={{ fontSize: '0.875rem', color: '#64748b', lineHeight: 1.6 }}>
                Mô phỏng kết quả chỉnh nha và phục hình răng chính xác đến từng micromet mà không cần lấy dấu cao su truyền thống.
              </p>
            </div>

            <div className="glass-panel" style={{ padding: '1.75rem' }}>
              <div style={{ width: '44px', height: '44px', borderRadius: '10px', background: '#e0f2fe', color: '#0284c7', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem' }}>
                <Award size={22} />
              </div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.5rem' }}>Bác Sĩ Giàu Kinh Nghiệm</h3>
              <p style={{ fontSize: '0.875rem', color: '#64748b', lineHeight: 1.6 }}>
                100% bác sĩ tốt nghiệp Đại Học Y Dược, tu nghiệp quốc tế chuyên sâu về Chỉnh nha, Phục hình & Implant.
              </p>
            </div>

            <div className="glass-panel" style={{ padding: '1.75rem' }}>
              <div style={{ width: '44px', height: '44px', borderRadius: '10px', background: '#ecfdf5', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem' }}>
                <ShieldCheck size={22} />
              </div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.5rem' }}>Vô Trùng Khép Kín</h3>
              <p style={{ fontSize: '0.875rem', color: '#64748b', lineHeight: 1.6 }}>
                Quy trình tiệt trùng 8 bước với lò hấp Melag của Đức, đảm bảo mỗi bệnh nhân một bộ dụng cụ riêng biệt.
              </p>
            </div>

            <div className="glass-panel" style={{ padding: '1.75rem' }}>
              <div style={{ width: '44px', height: '44px', borderRadius: '10px', background: '#f5f3ff', color: '#6366f1', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem' }}>
                <Clock size={22} />
              </div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.5rem' }}>Đặt Lịch & Hàng Chờ 4.0</h3>
              <p style={{ fontSize: '0.875rem', color: '#64748b', lineHeight: 1.6 }}>
                Chọn chính xác bác sĩ và khung giờ trống, check-in không cần xếp hàng, theo dõi hồ sơ y bạ trực tuyến.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Services */}
      <section style={{ padding: '4rem 0', backgroundColor: '#f8fafc' }}>
        <div className="container">
          <div style={{ textAlign: 'center', maxWidth: '640px', margin: '0 auto 3rem auto' }}>
            <h2 style={{ fontSize: '2rem', fontWeight: 800, color: '#0f172a' }}>Dịch Vụ Nha Khoa Toàn Diện</h2>
            <p style={{ color: '#64748b', marginTop: '0.5rem' }}>
              Giải pháp chăm sóc răng miệng chuyên sâu với chi phí minh bạch và bảo hành dài hạn
            </p>
          </div>

          <div className="grid grid-cols-3 gap-6">
            {[
              {
                title: 'Niềng Răng Thẩm Mỹ',
                desc: 'Mắc cài kim loại, sứ & máng trong suốt Invisalign căn chỉnh khớp cắn chuẩn.',
                price: 'Từ 25.000.000 đ',
                badge: 'Ưa chuộng',
              },
              {
                title: 'Cấy Ghép Implant',
                desc: 'Phục hồi răng mất trọn đời bằng trụ Thụy Sĩ/Hàn Quốc tích hợp xương nhanh.',
                price: 'Từ 14.500.000 đ/trụ',
                badge: 'Bảo hành trọn đời',
              },
              {
                title: 'Bọc Răng Sứ Thẩm Mỹ',
                desc: 'Răng toàn sứ Cercon HT, Zirconia trắng trong tự nhiên, chịu lực cao.',
                price: 'Từ 3.000.000 đ/răng',
                badge: 'Chính hãng',
              },
              {
                title: 'Tẩy Trắng Răng Laser',
                desc: 'Bật 3-5 tone chỉ sau 45 phút điều trị với ánh sáng lạnh không ê buốt.',
                price: '1.800.000 đ/liệu trình',
                badge: 'Nhanh chóng',
              },
              {
                title: 'Nhổ Răng Khôn Piezotome',
                desc: 'Nhổ răng số 8 bằng sóng siêu âm cao tần, giảm sưng đau, lành thương nhanh.',
                price: 'Từ 1.200.000 đ/răng',
                badge: 'Không đau',
              },
              {
                title: 'Cạo Vôi Răng & Đánh Bóng',
                desc: 'Làm sạch mảng bám vi khuẩn bằng đầu rung siêu âm, phòng ngừa viêm nha chu.',
                price: '250.000 đ/lần',
                badge: 'Định kỳ 6 tháng',
              },
            ].map((srv, idx) => (
              <div key={idx} className="glass-panel" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                    <span className="badge badge-success">{srv.badge}</span>
                  </div>
                  <h3 style={{ fontSize: '1.2rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.5rem' }}>{srv.title}</h3>
                  <p style={{ fontSize: '0.875rem', color: '#64748b', lineHeight: 1.6, marginBottom: '1.25rem' }}>{srv.desc}</p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid #e2e8f0', paddingTop: '1rem' }}>
                  <span style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0d9488' }}>{srv.price}</span>
                  <Link to="/booking" className="btn btn-outline" style={{ padding: '0.4rem 0.85rem', fontSize: '0.85rem' }}>
                    Đặt lịch
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Booking CTA Banner */}
      <section style={{ padding: '4rem 0', background: 'linear-gradient(135deg, #0d9488 0%, #0369a1 100%)', color: '#ffffff' }}>
        <div className="container" style={{ textAlign: 'center', maxWidth: '720px' }}>
          <h2 style={{ fontSize: '2.25rem', fontWeight: 800, marginBottom: '1rem' }}>
            Sẵn Sàng Nâng Tầm Nụ Cười Của Bạn?
          </h2>
          <p style={{ fontSize: '1.05rem', color: '#ccfbf1', marginBottom: '2rem', lineHeight: 1.6 }}>
            Hệ thống đặt lịch tự động kiểm tra slot trống và xác nhận ngay lập tức. Tiếp nhận khám nhanh chóng tại phòng khám mà không phải xếp hàng chờ đợi.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <Link to="/booking" className="btn" style={{ background: '#ffffff', color: '#0d9488', padding: '0.85rem 2rem', fontSize: '1rem', fontWeight: 700 }}>
              <Calendar size={18} /> Đặt Lịch Khám Trực Tuyến
            </Link>
            <a href="tel:19006868" className="btn" style={{ background: 'rgba(255,255,255,0.15)', color: '#ffffff', border: '1px solid rgba(255,255,255,0.3)', padding: '0.85rem 1.5rem', fontSize: '1rem' }}>
              <PhoneCall size={18} /> Gọi Hotline 1900 6868
            </a>
          </div>
        </div>
      </section>
    </div>
  );
};
