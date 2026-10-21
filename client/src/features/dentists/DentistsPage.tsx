import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Award, GraduationCap, Clock, Star } from 'lucide-react';

export const DentistsPage: React.FC = () => {
  const dentists = [
    {
      name: 'ThS. BS. Nguyễn Hoàng Nam',
      title: 'Giám Đốc Chuyên Môn — Trưởng Khoa Chỉnh Nha & Implant',
      exp: '16 năm kinh nghiệm',
      education: 'Thạc sĩ Chuyên ngành Răng Hàm Mặt — ĐH Y Dược TP.HCM, Chứng chỉ Chỉnh nha POS (Hoa Kỳ)',
      specialty: 'Chỉnh nha mắc cài, Invisalign, Cấy ghép Implant chuyên sâu',
      room: 'Phòng 201',
      rating: 4.9,
      reviewsCount: 380,
    },
    {
      name: 'BS. CKI. Lê Thị Mai Phương',
      title: 'Bác Sĩ Trưởng Khoa Thẩm Mỹ Răng Sứ',
      exp: '12 năm kinh nghiệm',
      education: 'Bác sĩ CKI Răng Hàm Mặt, Tu nghiệp dán sứ Veneer thẩm mỹ tại ĐH Yonsei (Hàn Quốc)',
      specialty: 'Thiết kế nụ cười DSD, Dán sứ Veneer Emax, Bọc răng toàn sứ',
      room: 'Phòng 202',
      rating: 4.8,
      reviewsCount: 295,
    },
    {
      name: 'ThS. BS. Trần Quốc Dũng',
      title: 'Chuyên Gia Tiểu Phẫu & Điều Trị Nha Chu',
      exp: '10 năm kinh nghiệm',
      education: 'Thạc sĩ Ngoại khoa Răng Hàm Mặt, Bác sĩ điều trị Bệnh viện Răng Hàm Mặt Trung Ương',
      specialty: 'Nhổ răng khôn không đau bằng sóng siêu âm Piezotome, Phẫu thuật nha chu',
      room: 'Phòng 103',
      rating: 5.0,
      reviewsCount: 420,
    },
    {
      name: 'BS. Đặng Hồng Phúc',
      title: 'Bác Sĩ Nha Khoa Tổng Quát & Nội Nha',
      exp: '8 năm kinh nghiệm',
      education: 'Bác sĩ Răng Hàm Mặt chính quy — Đại học Y Hà Nội',
      specialty: 'Nội nha vi phẫu, Trám răng thẩm mỹ vi thể, Nha khoa phòng ngừa',
      room: 'Phòng 102',
      rating: 4.7,
      reviewsCount: 190,
    },
  ];

  return (
    <div className="container" style={{ padding: '3.5rem 1.5rem' }}>
      <div style={{ textAlign: 'center', maxWidth: '720px', margin: '0 auto 3.5rem auto' }}>
        <h1 style={{ fontSize: '2.25rem', fontWeight: 800, color: '#0f172a' }}>Đội Ngũ Bác Sĩ Chuyên Khoa</h1>
        <p style={{ color: '#64748b', marginTop: '0.5rem', lineHeight: 1.6 }}>
          Các bác sĩ tại SmileCare không chỉ giỏi chuyên môn y khoa mà còn tận tâm lắng nghe, đồng hành cùng bạn trong từng giai đoạn điều trị.
        </p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
        {dentists.map((doc, idx) => (
          <div key={idx} className="glass-panel" style={{ padding: '2rem', display: 'flex', gap: '2rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <div
              style={{
                width: '120px',
                height: '120px',
                borderRadius: '20px',
                background: 'linear-gradient(135deg, #0d9488 0%, #0284c7 100%)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '2.5rem',
                fontWeight: 800,
                boxShadow: '0 8px 20px rgba(13, 148, 136, 0.25)',
                flexShrink: 0,
              }}
            >
              {doc.name.split(' ').slice(-1)[0][0]}
            </div>

            <div style={{ flex: 1, minWidth: '300px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.25rem' }}>
                <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a' }}>{doc.name}</h2>
                <span className="badge badge-success">⭐ {doc.rating} ({doc.reviewsCount} đánh giá)</span>
                <span className="badge badge-info">{doc.room}</span>
              </div>

              <div style={{ color: '#0d9488', fontWeight: 700, fontSize: '0.95rem', marginBottom: '0.75rem' }}>
                {doc.title}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.875rem', color: '#475569' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Clock size={16} color="#0d9488" /> <strong>Kinh nghiệm:</strong> {doc.exp}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <GraduationCap size={16} color="#0d9488" /> <strong>Đào tạo:</strong> {doc.education}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Award size={16} color="#0d9488" /> <strong>Chuyên môn sâu:</strong> {doc.specialty}
                </div>
              </div>
            </div>

            <div>
              <Link to="/booking" className="btn btn-primary" style={{ padding: '0.75rem 1.5rem', fontSize: '0.95rem' }}>
                <Calendar size={18} /> Đặt Lịch Với Bác Sĩ
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
