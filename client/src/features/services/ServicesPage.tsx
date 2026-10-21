import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, CheckCircle2, ShieldCheck } from 'lucide-react';

export const ServicesPage: React.FC = () => {
  const categories = [
    {
      name: 'Khám & Chẩn Đoán Hình Ảnh',
      services: [
        { name: 'Khám tổng quát răng miệng', duration: '20 phút', price: 'Miễn phí', note: 'Bác sĩ kiểm tra toàn diện' },
        { name: 'Chụp X-Quang Panorex toàn cảnh', duration: '15 phút', price: '150.000 đ', note: 'Khảo sát xương hàm & cung răng' },
        { name: 'Chụp CT Cone Beam 3D (Cung răng)', duration: '20 phút', price: '500.000 đ', note: 'Chỉ định cho cấy Implant & nhổ răng khôn' },
      ],
    },
    {
      name: 'Nha Khoa Thẩm Mỹ & Phục Hình',
      services: [
        { name: 'Tẩy trắng răng Laser Whitening tại phòng', duration: '45 phút', price: '1.800.000 đ', note: 'Bật tone nhanh không ê buốt' },
        { name: 'Dán sứ Veneer Emax cao cấp', duration: '60 phút', price: '6.500.000 đ/răng', note: 'Mài cực ít, bảo tồn răng gốc' },
        { name: 'Bọc răng toàn sứ Cercon HT (Đức)', duration: '60 phút', price: '4.500.000 đ/răng', note: 'Bảo hành chính hãng 10 năm' },
        { name: 'Bọc răng toàn sứ Zirconia', duration: '60 phút', price: '3.200.000 đ/răng', note: 'Chịu lực tốt, thẩm mỹ tự nhiên' },
      ],
    },
    {
      name: 'Chỉnh Nha & Niềng Răng',
      services: [
        { name: 'Niềng răng mắc cài kim loại chuẩn', duration: '60 phút', price: '25.000.000 - 32.000.000 đ', note: 'Hỗ trợ trả góp 0% lãi suất' },
        { name: 'Niềng răng mắc cài sứ tự buộc', duration: '60 phút', price: '40.000.000 - 48.000.000 đ', note: 'Thẩm mỹ cao, ít vướng víu' },
        { name: 'Niềng răng máng trong suốt Invisalign', duration: '60 phút', price: '65.000.000 - 110.000.000 đ', note: 'Nhập khẩu trực tiếp từ Mỹ' },
      ],
    },
    {
      name: 'Cấy Ghép Implant & Phục Hình',
      services: [
        { name: 'Trụ Implant Dentium (Hàn Quốc)', duration: '60 phút', price: '14.500.000 đ/trụ', note: 'Tích hợp xương ổn định' },
        { name: 'Trụ Implant Straumann (Thụy Sĩ)', duration: '60 phút', price: '28.000.000 đ/trụ', note: 'Tiêu chuẩn vàng phục hình toàn cầu' },
        { name: 'Ghép xương bột nhân tạo Bio-Oss', duration: '30 phút', price: '5.000.000 đ/vị trí', note: 'Tăng thể tích xương trước cấy' },
      ],
    },
    {
      name: 'Điều Trị Tổng Quát & Tiểu Phẫu',
      services: [
        { name: 'Cạo vôi răng & Đánh bóng siêu âm', duration: '30 phút', price: '250.000 đ', note: 'Loại bỏ mảng bám, êm dịu nướu' },
        { name: 'Trám răng thẩm mỹ Composite', duration: '30 phút', price: '400.000 đ/răng', note: 'Trùng màu răng thật' },
        { name: 'Điều trị tủy răng (Nội nha vi phẫu)', duration: '45 phút', price: '1.200.000 - 2.000.000 đ', note: 'Làm sạch ống tủy triệt để' },
        { name: 'Nhổ răng khôn Piezotome (Hàm trên)', duration: '30 phút', price: '1.200.000 đ/răng', note: 'Sóng siêu âm giảm sưng đau' },
        { name: 'Nhổ răng khôn mọc lệch/ngầm (Hàm dưới)', duration: '45 phút', price: '2.500.000 đ/răng', note: 'Chụp phim 3D khảo sát dây thần kinh' },
      ],
    },
  ];

  return (
    <div className="container" style={{ padding: '3.5rem 1.5rem' }}>
      <div style={{ textAlign: 'center', maxWidth: '720px', margin: '0 auto 3rem auto' }}>
        <h1 style={{ fontSize: '2.25rem', fontWeight: 800, color: '#0f172a' }}>Danh Mục Dịch Vụ & Bảng Giá Niêm Yết</h1>
        <p style={{ color: '#64748b', marginTop: '0.5rem', lineHeight: 1.6 }}>
          SmileCare cam kết công khai 100% chi phí điều trị. Không phát sinh chi phí ẩn trong suốt quá trình thăm khám.
        </p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '2.5rem' }}>
        {categories.map((cat, idx) => (
          <div key={idx} className="glass-panel" style={{ padding: '2rem' }}>
            <h2 style={{ fontSize: '1.35rem', fontWeight: 700, color: '#0d9488', marginBottom: '1.25rem', borderBottom: '2px solid #ccfbf1', paddingBottom: '0.5rem' }}>
              {cat.name}
            </h2>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.925rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #cbd5e1', color: '#475569' }}>
                    <th style={{ padding: '0.75rem 1rem' }}>Tên Dịch Vụ</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Thời Lượng</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Chi Phí Niêm Yết</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Ghi Chú Chuyên Môn</th>
                    <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Thao Tác</th>
                  </tr>
                </thead>
                <tbody>
                  {cat.services.map((item, sIdx) => (
                    <tr key={sIdx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '1rem', fontWeight: 600, color: '#0f172a' }}>{item.name}</td>
                      <td style={{ padding: '1rem', color: '#64748b' }}>⏱ {item.duration}</td>
                      <td style={{ padding: '1rem', fontWeight: 700, color: '#0d9488' }}>{item.price}</td>
                      <td style={{ padding: '1rem', color: '#64748b', fontSize: '0.85rem' }}>{item.note}</td>
                      <td style={{ padding: '1rem', textAlign: 'right' }}>
                        <Link to="/booking" className="btn btn-outline" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}>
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
    </div>
  );
};
