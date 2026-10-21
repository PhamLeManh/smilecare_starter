# SmileCare — Kiến Trúc Hệ Thống & Đặc Tả Quy Trình

## 1. Tổng quan Kiến Trúc (Architecture Overview)

Hệ thống **SmileCare** được thiết kế theo mô hình **Unified Modular Monolith** với cơ sở dữ liệu dùng chung (Single Shared Database) và 1 Backend API duy nhất phục vụ 4 phân hệ (Multi-Portal Frontend) thông qua cơ chế phân quyền RBAC (Role-Based Access Control).

```
                            ┌───────────────────────────────────────────────┐
                            │               SmileCare Database              │
                            │                    (MySQL)                    │
                            └──────────────────────▲────────────────────────┘
                                                   │
                                                   │ Prisma / Kysely / TypeORM / Raw SQL
                                                   │
                            ┌──────────────────────┴────────────────────────┐
                            │               SmileCare Backend               │
                            │         (Node.js + Express + TypeScript)      │
                            └──────────────────────▲────────────────────────┘
                                                   │
                                                   │ RESTful API + JWT / RBAC
                                                   │
        ┌───────────────────────────┬──────────────┴────────────┬───────────────────────────┐
        │                           │                           │                           │
┌───────┴──────────┐     ┌──────────┴────────┐      ┌───────────┴──────────┐     ┌──────────┴────────┐
│    Phân hệ A     │     │     Phân hệ B     │      │      Phân hệ C       │     │     Phân hệ D     │
│ Patient Portal   │     │ Receptionist      │      │    Dentist Portal    │     │   Admin Portal    │
│  (Bệnh nhân)     │     │   (Lễ tân)        │      │   (Bác sĩ nha khoa)  │     │ (Quản trị phòng)  │
└──────────────────┘     └───────────────────┘      └──────────────────────┘     └───────────────────┘
```

---

## 2. Chi Tiết 4 Phân Hệ & Ma Trận Phân Quyền (RBAC)

### A. Website Dành Cho Bệnh Nhân (Patient Portal)
- **Role:** `PATIENT` (hoặc `GUEST` trước khi đăng nhập)
- **Chức năng chính:**
  - Trang chủ: Giới thiệu phòng khám, đội ngũ y bác sĩ, công nghệ nha khoa, đánh giá khách hàng.
  - Danh mục dịch vụ & Bảng giá minh bạch.
  - Đặt lịch khám trực tuyến (Online Booking Wizard): Chọn chuyên khoa/dịch vụ -> Chọn bác sĩ mong muốn -> Chọn ngày & khung giờ trống (time-slots) -> Nhập thông tin & ghi chú.
  - Xác thực người dùng: Đăng ký, đăng nhập, xác minh OTP qua Email/SMS, cập nhật hồ sơ cá nhân.
  - Tra cứu lịch hẹn cá nhân: Xem trạng thái lịch hẹn (`PENDING`, `CONFIRMED`, `COMPLETED`, `CANCELLED`), yêu cầu đổi lịch hoặc hủy lịch trước giờ khám quy định.
  - Quản lý hồ sơ y tế cá nhân: Tra cứu lịch sử điều trị, đơn thuốc, ảnh chụp/sơ đồ răng và hóa đơn thanh toán của bản thân.

### B. Hệ Thống Lễ Tân (Receptionist Portal)
- **Role:** `RECEPTIONIST`
- **Chức năng chính:**
  - Lịch khám tổng thể (Calendar/Scheduler View): Xem theo ngày, tuần, theo từng bác sĩ hoặc phòng điều trị.
  - Tiếp nhận & Hồ sơ: Tìm kiếm nhanh hồ sơ bệnh nhân theo SĐT/Mã bệnh nhân/CCCD; tạo mới hồ sơ bệnh nhân vãng lai hoặc bệnh nhân mới.
  - Tiếp đón & Hàng chờ (Check-in & Queue Management): Xác nhận bệnh nhân đã đến phòng khám, gán số thứ tự, đưa vào hàng chờ khám (Waiting Room).
  - Quản lý lịch biến động: Xử lý yêu cầu đổi/hủy lịch của bệnh nhân, ghi nhận bệnh nhân vắng mặt (`NO_SHOW`), sắp xếp bù lịch.
  - Đặt lịch tại chỗ: Hỗ trợ đặt lịch khám mới trực tiếp tại quầy hoặc qua điện thoại hotline.
  - Hỗ trợ thanh toán ban đầu & in phiếu tiếp nhận.

### C. Hệ Thống Bác Sĩ Nha Khoa (Dentist Portal)
- **Role:** `DENTIST`
- **Chức năng chính:**
  - Lịch làm việc cá nhân: Xem danh sách bệnh nhân được phân công theo ca làm việc, thứ tự gọi vào khám.
  - Khám lâm sàng & Hồ sơ bệnh án điện tử (EMR): Xem tiền sử bệnh lý, dị ứng, các lần khám trước.
  - Sơ đồ răng tương tác (Interactive Odontogram): Đánh dấu trực quan tình trạng răng theo chuẩn quốc tế FDI (răng sâu, mòn men, viêm tủy, răng khôn, răng sứ, implant, mất răng).
  - Kế hoạch điều trị nhiều giai đoạn (Multi-session Treatment Plan): Lập lộ trình điều trị nhiều buổi, dự toán chi phí, chỉ định thủ thuật từng buổi.
  - Kê đơn thuốc & Vật liệu tiêu hao: Tạo đơn thuốc theo danh mục thuốc chuẩn, ghi chú liều dùng, hướng dẫn tái khám.
  - Theo dõi tiến độ điều trị: Ghi nhận kết quả sau từng buổi thủ thuật, lưu ảnh trước/sau điều trị (Before/After photos).

### D. Hệ Thống Quản Trị Phòng Khám (Admin Portal)
- **Role:** `ADMIN` (Super Admin & Clinic Manager)
- **Chức năng chính:**
  - Quản trị tài khoản & Phân quyền: Cấp tài khoản Bác sĩ, Lễ tân, Quản trị viên; tạo lời mời kích hoạt bảo mật qua email; khóa/mở khóa tài khoản.
  - Quản lý nhân sự & Ca trực: Thiết lập lịch làm việc tuần, phân ca trực, duyệt ngày nghỉ/nghỉ phép của bác sĩ và nhân viên.
  - Danh mục & Bảng giá: Quản lý dịch vụ nha khoa, thời lượng điều trị tiêu chuẩn (duration), bảng giá dịch vụ và chính sách ưu đãi.
  - Quản trị tài chính & Kế toán: Quản lý hóa đơn, công nợ, khoản đã thanh toán/còn lại, quản lý phương thức thanh toán (Tiền mặt, Thẻ, Chuyển khoản, Ví điện tử).
  - Báo cáo thống kê (Analytics Dashboard): Báo cáo tỷ lệ lấp đầy lịch khám, doanh thu theo bác sĩ/dịch vụ, tỷ lệ chuyển đổi, tỷ lệ vắng mặt (No-show rate).
  - Nhật ký hoạt động (Audit Logs) & Cấu hình: Ghi vết toàn bộ hành vi nhạy cảm (sửa bệnh án, chỉnh sửa giá, xóa lịch hẹn), cấu hình tham số hệ thống.

---

## 3. Quy Trình Nghiệp Vụ Chuẩn (Business Workflows)

### 3.1. Quy Trình Khám & Điều Trị 7 Bước

```mermaid
graph TD
    Step1["1. ĐẶT LỊCH<br/>Bệnh nhân / Lễ tân chọn dịch vụ, bác sĩ & khung giờ"] --> Step2["2. XÁC NHẬN<br/>Hệ thống kiểm tra xung đột ca trực, thời lượng & xác nhận lịch"]
    Step2 --> Step3["3. TIẾP NHẬN & CHECK-IN<br/>Bệnh nhân đến phòng khám, lễ tân check-in & cấp số hàng chờ"]
    Step3 --> Step4["4. KHÁM NHA KHOA<br/>Bác sĩ khám lâm sàng, ghi nhận sơ đồ răng (Odontogram) & chẩn đoán"]
    Step4 --> Step5{"Cần điều trị nhiều buổi?"}
    Step5 -- Có --> Step5A["5. LẬP KẾ HOẠCH ĐIỀU TRỊ<br/>Tạo phác đồ nhiều giai đoạn, dự toán chi phí & tạo lịch hẹn đợt sau"]
    Step5 -- Không / Buổi đơn --> Step6["6. GHI NHẬN DỊCH VỤ & THANH TOÁN<br/>Xuất hóa đơn, thu tiền đợt khám/tạm ứng, cập nhật số dư còn lại"]
    Step5A --> Step6
    Step6 --> Step7["7. KẾT THÚC & TÁI KHÁM<br/>Lưu bệnh án, hướng dẫn chăm sóc, gửi thông báo nhắc lịch tái khám"]
```

### 3.2. Quy Trình Đăng Ký & Kích Hoạt Tài Khoản

#### A. Bệnh Nhân (Self-Registration)
1. Bệnh nhân bấm **Đăng ký** trên Website SmileCare.
2. Nhập: Họ tên, Email hoặc Số điện thoại, Mật khẩu.
3. Hệ thống gửi mã OTP hoặc Link xác minh qua Email / SMS.
4. Bệnh nhân xác nhận mã OTP -> Tài khoản chuyển sang trạng thái `ACTIVE`.
5. Đăng nhập và bổ sung thông tin hồ sơ y tế (năm sinh, địa chỉ, tiền sử bệnh lý).
6. Bắt đầu đặt lịch khám.

#### B. Bác Sĩ Nha Khoa (Admin-Initiated Invitation)
1. Quản trị viên vào Admin Portal -> **Tạo hồ sơ Bác sĩ**.
2. Nhập thông tin: Mã nhân viên, Họ tên, Chuyên khoa, Số chứng chỉ hành nghề, Email công việc, Số điện thoại.
3. Hệ thống sinh mã kích hoạt (Activation Token có thời hạn 48h) và gửi email kích hoạt tới bác sĩ.
4. Bác sĩ mở link trong email -> Nhập mật khẩu mới an toàn.
5. Quản trị viên tiến hành cấu hình Lịch làm việc tuần (Shifts/Schedules) và phân quyền trước khi kích hoạt hoạt động chính thức.

#### C. Lễ Tân (Admin-Initiated Invitation)
1. Quản trị viên vào Admin Portal -> **Thêm Lễ tân**.
2. Nhập: Mã nhân viên, Họ tên, Email công việc.
3. Hệ thống gửi email liên kết kích hoạt có thời hạn.
4. Lễ tân nhấn link xác nhận và thiết lập mật khẩu cá nhân.
5. Quản trị viên phân quyền tiếp nhận bệnh nhân, đặt lịch và quản lý hàng chờ.

---

## 4. Kiến Trúc Cơ Sở Dữ Liệu (Database Architecture)

Cơ sở dữ liệu MySQL chuẩn hóa 3NF được chia thành các nhóm bảng logic:

| Nhóm chức năng | Tên bảng MySQL | Mô tả |
| :--- | :--- | :--- |
| **Xác thực & Người dùng** | `users`, `user_tokens`, `roles`, `permissions`, `role_permissions` | Quản lý tài khoản, mật khẩu băm (bcrypt), token kích hoạt/reset, JWT refresh tokens |
| **Hồ sơ nhân sự & Bác sĩ** | `dentists`, `staff`, `dentist_schedules`, `dentist_time_offs` | Hồ sơ bác sĩ, nhân viên lễ tân, ca trực tuần, ngày nghỉ phép |
| **Bệnh nhân & Y bạ** | `patients`, `medical_alerts` | Hồ sơ hành chính bệnh nhân, mã định danh, tiền sử bệnh lý nền & dị ứng |
| **Dịch vụ nha khoa** | `service_categories`, `services` | Danh mục dịch vụ, đơn giá niêm yết, thời lượng điều trị (phút) |
| **Lịch hẹn & Tiếp đón** | `appointments`, `appointment_status_logs`, `queue_entries` | Lịch hẹn khám, lịch sử thay đổi trạng thái, hàng chờ tại phòng khám |
| **Khám & Kế hoạch điều trị** | `encounters`, `odontograms`, `treatment_plans`, `treatment_sessions` | Lượt khám, sơ đồ răng FDI (răng 11-48), phác đồ điều trị nhiều buổi |
| **Đơn thuốc** | `prescriptions`, `prescription_items` | Toa thuốc kê sau buổi khám, hướng dẫn liều dùng |
| **Hóa đơn & Thanh toán** | `invoices`, `invoice_items`, `payments` | Hóa đơn điều trị, chi tiết dịch vụ, thanh toán từng phần, theo dõi công nợ |
| **Hệ thống & Giám sát** | `audit_logs`, `system_settings` | Ghi vết nhật ký thao tác (Audit trail), tham số vận hành |
