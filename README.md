# SmileCare — Hệ Thống Quản Lý Phòng Khám Nha Khoa Toàn Diện

**SmileCare** (`smilecare-starter`) là hệ thống quản lý vận hành phòng khám nha khoa xây dựng theo kiến trúc **Unified Modular Monolith**, sử dụng một cơ sở dữ liệu **MySQL** dùng chung, một **Backend RESTful API** (Node.js + Express + TypeScript) và một **Frontend SPA** (React + Vite + TypeScript) phục vụ đồng thời **4 phân hệ (Portals)** thông qua cơ chế xác thực **JWT** và phân quyền **RBAC (Role-Based Access Control)**.

---

## Mục Lục

- [1. Tổng Quan & Kiến Trúc Hệ Thống](#1-tổng-quan--kiến-trúc-hệ-thống)
- [2. Công Nghệ Sử Dụng (Tech Stack)](#2-công-nghệ-sử-dụng-tech-stack)
- [3. Phân Tích Chi Tiết 4 Phân Hệ & Chức Năng](#3-phân-tích-chi-tiết-4-phân-hệ--chức-năng)
- [4. Phân Tích Kiến Trúc Kỹ Thuật & Luồng Nghiệp Vụ Cốt Lõi](#4-phân-tích-kiến-trúc-kỹ-thuật--luồng-nghiệp-vụ-cốt-lõi)
- [5. Cấu Trúc Thư Mục Dự Án](#5-cấu-trúc-thư-mục-dự-án)
- [6. Danh Sách Nhóm API Chính](#6-danh-sách-nhóm-api-chính)
- [7. Hướng Dẫn Cài Đặt & Chạy Chương Trình](#7-hướng-dẫn-cài-đặt--chạy-chương-trình)
- [8. Tài Khoản Mẫu (Seed Data) & Kiểm Thử](#8-tài-khoản-mẫu-seed-data--kiểm-thử)
- [9. Tài Liệu Tham Khảo Nội Bộ](#9-tài-liệu-tham-khảo-nội-bộ)

---

## 1. Tổng Quan & Kiến Trúc Hệ Thống

Thay vì tách rời thành nhiều ứng dụng độc lập khó đồng bộ dữ liệu, SmileCare hợp nhất toàn bộ quy trình từ **đặt lịch trực tuyến → tiếp đón hàng chờ → khám lâm sàng & sơ đồ răng → phác đồ nhiều buổi → xuất hóa đơn & thanh toán VietQR** trên một nền tảng duy nhất:

```text
                    ┌──────────────────────────────────────────┐
                    │         MySQL Shared Database            │
                    │     (Local MySQL / Cloud MySQL + SSL)    │
                    └────────────────────▲─────────────────────┘
                                         │ mysql2/promise (Pool + Transactions)
                    ┌────────────────────┴─────────────────────┐
                    │         SmileCare Backend API            │
                    │   Node.js + Express + TypeScript (:5000) │
                    │   JWT (HS256) + RBAC + Zod + MailService │
                    └────────────────────▲─────────────────────┘
                                         │ REST API (/api/*)
      ┌──────────────────┬───────────────┴──────────────┬──────────────────┐
      │                  │                              │                  │
┌─────┴──────┐    ┌──────┴──────┐                ┌──────┴──────┐    ┌──────┴──────┐
│ Phân hệ A  │    │  Phân hệ B  │                │  Phân hệ C  │    │  Phân hệ D  │
│ Bệnh nhân  │    │   Lễ tân    │                │   Bác sĩ    │    │  Quản trị   │
│  (Public/  │    │(/reception) │                │ (/dentist)  │    │  (/admin)   │
│  PATIENT)  │    │             │                │             │    │             │
└────────────┘    └─────────────┘                └─────────────┘    └─────────────┘
```

### Luồng phát triển & phục vụ giao diện
- **Môi trường phát triển (Development):** Vite dev server chạy tại `http://localhost:5173` và proxy mọi request `/api` sang Express server tại `http://localhost:5000` (cấu hình trong `client/vite.config.ts`).
- **Môi trường Production:** Express server (`server/src/app.ts`) tự động phục vụ bundle tĩnh `client/dist` kèm SPA fallback cho các đường dẫn không phải `/api`, `/uploads` hoặc `/health`. Ngoài ra dự án có sẵn `wrangler.jsonc` nếu triển khai frontend tĩnh trên Cloudflare.

---

## 2. Công Nghệ Sử Dụng (Tech Stack)

| Thành phần | Công nghệ / Thư viện | Vai trò |
| :--- | :--- | :--- |
| **Frontend** | React `18.3`, TypeScript `5.7`, Vite `6.0` | Xây dựng giao diện SPA đa phân hệ |
| **Routing & Icons** | `react-router-dom` `6.28`, `lucide-react` `0.469` | Điều hướng phân quyền (`ProtectedRoute`) & bộ icon |
| **Backend** | Node.js, Express `4.21`, TypeScript `5.7`, `tsx` | RESTful API, xử lý nghiệp vụ & phục vụ file tĩnh |
| **Cơ sở dữ liệu** | MySQL (`mysql2/promise` `3.12`) | Connection Pool, Transaction, Row-level lock (`FOR UPDATE`) |
| **Bảo mật & Validate** | `jsonwebtoken`, `bcryptjs`, `helmet`, `cors`, `zod` | JWT `HS256`, băm mật khẩu, HTTP security headers, validate request |
| **Email & Thông báo** | `nodemailer`, Brevo API, Resend API, Mail Webhook | Gửi OTP đăng ký, email kích hoạt nhân sự, lịch hẹn & hóa đơn kèm VietQR |
| **Kiểm thử & Tiện ích** | `node:test`, `assert/strict`, `concurrently`, `morgan` | Unit/Integration tests và chạy song song server/client |

---

## 3. Phân Tích Chi Tiết 4 Phân Hệ & Chức Năng

### Phân hệ A — Cổng Bệnh Nhân & Website Công Khai (`PATIENT` / Public)
- **Routes chính:** `/`, `/services`, `/dentists`, `/booking`, `/login`, `/register`, `/activate`, `/my-appointments`, `/my-records`, `/profile`.
- **Chức năng:**
  - Xem giới thiệu phòng khám, danh sách dịch vụ nha khoa kèm bảng giá/thời lượng và đội ngũ bác sĩ.
  - **Đăng ký & Xác thực OTP:** Bệnh nhân tự đăng ký (`/api/auth/register-patient`), nhận mã OTP qua email và xác minh (`/api/auth/verify-otp`) để kích hoạt tài khoản (`ACTIVE`).
  - **Đặt lịch khám trực tuyến:** Chọn dịch vụ, bác sĩ, ngày khám và tra cứu các khung giờ trống theo thời gian thực (`/api/appointments/available-slots`).
  - **Quản lý lịch hẹn & hồ sơ cá nhân:** Xem lịch sử/trạng thái lịch hẹn, dời lịch hoặc hủy lịch; xem hồ sơ các lượt khám (`encounters`), sơ đồ răng FDI cá nhân, phác đồ điều trị và danh sách hóa đơn; báo đã chuyển khoản VietQR (`/api/invoices/:id/report-transfer`).

### Phân hệ B — Cổng Lễ Tân (`RECEPTIONIST`)
- **Routes chính:** `/reception`, `/reception/queue`, `/reception/schedule`, `/reception/patients`, `/reception/billing`, `/reception/profile`. *(Vai trò `ADMIN` cũng có quyền truy cập phân hệ này).*
- **Chức năng:**
  - **Quản lý hàng chờ trực tiếp (Live Queue Board):** Check-in bệnh nhân đã đặt lịch để cấp số thứ tự trong ngày (`WAITING`), gọi vào phòng (`CALLED`), bắt đầu khám (`SERVING`), hoàn tất (`COMPLETED`) hoặc đánh dấu vắng (`SKIPPED`).
  - **Tiếp nhận bệnh nhân vãng lai (Walk-in) & Đặt lịch tại quầy:** Tạo nhanh hồ sơ bệnh nhân mới (`/api/patients/walk-in`) hoặc đặt lịch hộ bệnh nhân; hệ thống tự gửi email thông báo lịch hẹn cho bệnh nhân nếu có địa chỉ email.
  - **Quản lý lịch khám tổng thể:** Xem, xác nhận, đổi lịch hoặc đánh dấu hủy/vắng mặt.
  - **Thu ngân & Hóa đơn:** Tạo hóa đơn (`/api/invoices`), gửi lại email hóa đơn kèm QR, ghi nhận thanh toán từng phần hoặc xác nhận đã thanh toán toàn bộ.

### Phân hệ C — Cổng Bác Sĩ Nha Khoa (`DENTIST`)
- **Routes chính:** `/dentist`, `/dentist/schedule`, `/dentist/odontogram`, `/dentist/encounters`, `/dentist/treatment-plans`, `/dentist/profile`. *(Vai trò `ADMIN` cũng có quyền truy cập phân hệ này).*
- **Chức năng:**
  - **Lịch làm việc & Hàng chờ khám:** Theo dõi danh sách bệnh nhân được phân công theo ngày, cập nhật ca trực cá nhân và gửi yêu cầu nghỉ phép (`/api/dentists/me/time-offs`).
  - **Phiên khám lâm sàng & Bệnh án điện tử (`/api/encounters`):** Mở lượt khám, ghi nhận triệu chứng/chẩn đoán (bắt buộc nhập chẩn đoán xác định khi hoàn tất phiên khám), chỉ định thủ thuật và kê đơn thuốc.
  - **Sơ đồ răng tương tác chuẩn FDI (`/api/odontograms`):** Đánh dấu trạng thái từng răng cho cả răng vĩnh viễn (`11–18`, `21–28`, `31–38`, `41–48`) và răng sữa (`51–55`, `61–65`, `71–75`, `81–85`), hỗ trợ chuẩn hóa bề mặt răng (`O`, `M`, `D`, `B`, `L`) và 9 mã tình trạng (`HEALTHY`, `CARIES`, `PULPITIS`, `MISSING`, `CROWN`, `IMPLANT`, `FILLED`, `EXTRACTION_INDICATED`, `PERIODONTAL`).
  - **Phác đồ điều trị nhiều buổi (`/api/treatment-plans`):** Lập lộ trình gồm nhiều buổi điều trị theo từng răng/dịch vụ, tự động tính tiến độ hoàn thành (`COMPLETED` khi các buổi hiệu lực hoàn tất) và đặt lịch hẹn trực tiếp cho từng buổi.
  - **Tự động lập hóa đơn sau khám:** Khi hoàn tất phiên khám, hệ thống tự tổng hợp dịch vụ/thủ thuật để tạo hóa đơn (nếu chưa có) và gửi email hóa đơn kèm mã QR tới bệnh nhân.

### Phân hệ D — Cổng Quản Trị Phòng Khám (`ADMIN`)
- **Routes chính:** `/admin`, `/admin/staff`, `/admin/patients`, `/admin/services`, `/admin/invoices`, `/admin/reports`, `/admin/audit-logs`, `/admin/profile`.
- **Chức năng:**
  - **Quản trị nhân sự & kích hoạt tài khoản:** Mời Bác sĩ/Lễ tân/Quản trị viên (`/api/auth/invite-staff`) qua Activation Token gửi về email (hiệu lực mặc định 48 giờ), gửi lại link kích hoạt, khóa/mở khóa hoặc xóa tài khoản nhân sự.
  - **Quản lý bệnh nhân & dịch vụ:** Tạo/sửa/khóa/reset mật khẩu tài khoản bệnh nhân; thêm/sửa/xóa danh mục dịch vụ, đơn giá và thời lượng điều trị.
  - **Quản trị lịch bác sĩ & tài chính:** Cấu hình ca làm việc cho từng bác sĩ, duyệt đơn nghỉ phép, áp dụng giảm giá hoặc hủy hóa đơn, xem thống kê doanh thu (`/api/invoices/stats/revenue`).
  - *Lưu ý hiện trạng mã nguồn:* Trang `AdminReportsPage.tsx` và `AdminAuditLogsPage.tsx` ở frontend hiện đóng vai trò giao diện tổng hợp/khung mở rộng (chưa gắn đủ endpoint báo cáo chuyên sâu và endpoint `/api/audit-logs` ở backend); tương tự một số thư mục trống trong `server/src/modules/` (`payments`, `prescriptions`, `schedules`, `staff`, `users`) được giữ sẵn cho kế hoạch tách module về sau.

---

## 4. Phân Tích Kiến Trúc Kỹ Thuật & Luồng Nghiệp Vụ Cốt Lõi

1. **Chống trùng lịch đồng thời (Concurrency Control):**
   - Trong `AppointmentService.bookAppointment`, hệ thống mở MySQL Transaction và khóa dòng bác sĩ bằng `SELECT ... FROM dentists WHERE id = ? FOR UPDATE`. Mọi kiểm tra ngày nghỉ phép, ca trực trong tuần (`dentist_schedules`) và kiểm tra chồng lấn khung giờ theo `duration_minutes` đều thực hiện bên trong transaction này, giúp loại bỏ race condition khi nhiều người đặt cùng một khung giờ.
2. **Bảo mật JWT & Chống leo thang đặc quyền / IDOR:**
   - Middleware `authenticateJWT` (`server/src/middlewares/auth.middleware.ts`) xác thực chữ ký `HS256` và **truy vấn lại bảng `users`** trên từng request để chặn ngay tài khoản đã bị `SUSPENDED` hoặc chưa `ACTIVE`.
   - `authorizeRoles(...)` kiểm tra vai trò ở tầng route, kết hợp kiểm tra quyền sở hữu (`patient_id` / `dentist_id`) ở controller/service để bệnh nhân chỉ xem được lịch hẹn, bệnh án, sơ đồ răng và hóa đơn của chính mình.
   - Trong môi trường `production`, `server/src/config/env.ts` bắt buộc `JWT_ACCESS_SECRET` và `JWT_REFRESH_SECRET` dài tối thiểu 32 ký tự và không dùng giá trị mặc định.
3. **Cơ chế gửi Email đa kênh (Local & Cloud):**
   - `MailService` (`server/src/shared/mail.service.ts`) ưu tiên gửi qua **Brevo HTTPS API** → **Resend HTTPS API** → **HTTPS Webhook** → **SMTP (Gmail/Nodemailer)** → **Console log (dev fallback)**. Thiết kế này giúp triển khai ổn định trên các nền tảng PaaS (như Render Free) thường chặn cổng SMTP `25/465/587`.
4. **Tự động khởi tạo bảng lâm sàng mở rộng:**
   - Khi khởi động (`server/src/server.ts`), hàm `ensureFullWeekDentistSchedules()` đảm bảo bác sĩ có lịch làm việc đủ 7 ngày (08:00–17:30 nếu chưa cấu hình), và `ensureClinicalTables()` tự tạo bảng `treatment_plans`, `treatment_plan_sessions` cũng như cập nhật các cột cần thiết trên `odontograms` và `invoices`.

---

## 5. Cấu Trúc Thư Mục Dự Án

```text
smilecare_starter/
├── package.json                     # Scripts gốc: install:all, dev, build, db:seed, db:clear
├── wrangler.jsonc                   # Cấu hình deploy SPA tĩnh (client/dist)
├── database/
│   └── schema.sql                   # File schema (hiện đang trống, cần nạp schema nền tảng vào MySQL)
├── docs/
│   ├── architecture_and_workflow.md # Đặc tả kiến trúc 4 phân hệ & quy trình 7 bước
│   └── appointments_and_queue_api.md# Tài liệu API lịch hẹn & hàng chờ
├── client/                          # Frontend React + Vite + TypeScript
│   ├── vite.config.ts               # Dev port 5173, proxy /api -> http://localhost:5000
│   ├── public/images/payment-qr.png # Ảnh QR thanh toán tĩnh
│   └── src/
│       ├── features/                # Modules giao diện: admin, appointments, auth, dentists, invoices, patients, services, treatments
│       ├── layouts/                 # PublicLayout, PortalLayout
│       ├── routes/                  # AppRoutes.tsx, ProtectedRoute.tsx
│       ├── services/api.ts          # Fetch wrapper tự đính kèm Bearer token
│       └── hooks/, types/, utils/
└── server/                          # Backend Node.js + Express + TypeScript
    ├── .env.example                 # Mẫu biến môi trường cho Backend
    ├── tests/
    │   └── security-and-booking.test.ts # Bộ test bảo mật, RBAC, booking & lâm sàng
    └── src/
        ├── app.ts                   # Khởi tạo Express, Helmet, CORS, static uploads & client/dist
        ├── server.ts                # Entry point, kiểm tra DB, đồng bộ bảng & lắng nghe cổng
        ├── config/env.ts            # Đọc & kiểm tra biến môi trường
        ├── database/
        │   ├── db.ts                # MySQL pool, SSL config & ensureClinicalTables()
        │   └── seeds/
        │       ├── seed.ts          # Khởi tạo tài khoản & dữ liệu mẫu
        │       └── clear.ts         # Dọn sạch dữ liệu mẫu, chỉ giữ lại Admin
        ├── middlewares/             # auth.middleware.ts, error.middleware.ts, validate.middleware.ts
        ├── modules/                 # auth, appointments (+ queue), patients, services, dentists, encounters, odontograms, treatments, invoices
        └── shared/                  # mail.service.ts, response.ts, types.ts
```

---

## 6. Danh Sách Nhóm API Chính

Tất cả API (trừ `/health`) đều có tiền tố `/api` và trả về JSON chuẩn `{ success, message, data }`:

| Prefix | Mô tả chức năng chính |
| :--- | :--- |
| `GET /health` | Kiểm tra trạng thái server, uptime và kết nối MySQL |
| `/api/auth` | Đăng ký bệnh nhân, xác thực/gửi lại OTP, đăng nhập, kích hoạt nhân sự (`/activate`), mời nhân sự, quản lý hồ sơ `/me`, đổi mật khẩu, CRUD nhân sự & bệnh nhân (Admin) |
| `/api/appointments` | Tra cứu slot trống (`GET /available-slots`), đặt lịch, xem danh sách/chi tiết, cập nhật trạng thái, dời lịch |
| `/api/queue` | Check-in cấp số thứ tự (`POST /check-in`), bảng hàng chờ hôm nay (`GET /today`), gọi khám, bắt đầu khám, hoàn tất, bỏ qua |
| `/api/patients` | Hồ sơ bệnh nhân cá nhân (`/me`), tìm kiếm nhanh, tạo bệnh nhân walk-in, xem/cập nhật hồ sơ & lịch sử khám |
| `/api/services` | Danh mục & danh sách dịch vụ nha khoa, bác sĩ theo dịch vụ, CRUD dịch vụ (Admin) |
| `/api/dentists` | Danh sách bác sĩ & lịch làm việc công khai; bác sĩ tự quản lý ca trực, xin nghỉ phép; Admin duyệt nghỉ phép & chỉnh sửa |
| `/api/encounters` | Tạo/cập nhật/hoàn tất phiên khám lâm sàng, thêm/xóa thủ thuật và đơn thuốc |
| `/api/odontograms` | Lấy và lưu sơ đồ răng FDI theo bệnh nhân |
| `/api/treatment-plans` | Tạo/cập nhật phác đồ điều trị, quản lý từng buổi (`sessions`) và đặt lịch hẹn cho buổi điều trị |
| `/api/invoices` | Thống kê doanh thu, xem/tạo hóa đơn, gửi email VietQR, áp dụng giảm giá, bệnh nhân báo đã chuyển khoản, ghi nhận thanh toán/xác nhận đã thu, hủy hóa đơn |

Chi tiết payload mẫu của phần Lịch hẹn & Hàng chờ có thể xem thêm tại [docs/appointments_and_queue_api.md](docs/appointments_and_queue_api.md).

---

## 7. Hướng Dẫn Cài Đặt & Chạy Chương Trình

### Bước 1: Chuẩn bị môi trường (Prerequisites)
- **Node.js** phiên bản **20.x** hoặc **22.x LTS** (đi kèm `npm`).
- **MySQL** phiên bản **8.0+** (cài cục bộ hoặc sử dụng MySQL Cloud như Aiven, TiDB Cloud, Railway, AWS RDS).

### Bước 2: Cài đặt thư viện (Dependencies)
Tại thư mục gốc của dự án (`smilecare_starter`), chạy lệnh sau để cài đặt đầy đủ cho cả root, `server/` và `client/`:

```bash
npm run install:all
```

*(Hoặc cài thủ công từng thư mục: `npm install`, `npm install --prefix server`, `npm install --prefix client`.)*

### Bước 3: Chuẩn bị Cơ sở dữ liệu MySQL
1. Tạo database mới trong MySQL (khuyến nghị charset `utf8mb4`):
   ```sql
   CREATE DATABASE smilecare_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
2. **Lưu ý về Schema:** File `database/schema.sql` trong repository hiện tại đang trống (`0 bytes`). Trước khi chạy `db:seed` hoặc khởi động nghiệp vụ, hãy đảm bảo database `smilecare_db` đã được nạp đầy đủ các bảng nền tảng (`roles`, `users`, `user_tokens`, `patients`, `medical_alerts`, `staff`, `dentists`, `dentist_schedules`, `dentist_time_offs`, `service_categories`, `services`, `appointments`, `appointment_status_logs`, `queue_entries`, `encounters`, `treatments`, `prescriptions`, `odontograms`, `invoices`, `invoice_items`, `payments`, `audit_logs`).
   - Khi server khởi động lần đầu và kết nối thành công MySQL, hệ thống sẽ tự chạy `ensureFullWeekDentistSchedules()` và `ensureClinicalTables()` để tạo thêm `treatment_plans`, `treatment_plan_sessions` cùng các cột mở rộng cần thiết.

### Bước 4: Cấu hình biến môi trường (`server/.env`)
Tạo file `.env` trong thư mục `server/` từ file mẫu:

```bash
# Windows (PowerShell)
Copy-Item server\.env.example server\.env

# macOS / Linux
cp server/.env.example server/.env
```

Mở `server/.env` và cập nhật các thông số phù hợp:

```env
PORT=5000
NODE_ENV=development

# 1. Kết nối MySQL
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=smilecare_db
# Để trống DB_SSL nếu chạy local (tự tắt với 127.0.0.1/localhost, tự bật với host từ xa/production)
DB_SSL=
DB_SSL_REJECT_UNAUTHORIZED=false
DB_SSL_CA=

# 2. JWT Secrets (tối thiểu 32 ký tự ngẫu nhiên, bắt buộc khi NODE_ENV=production)
# Tạo nhanh bằng lệnh: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
JWT_ACCESS_SECRET=replace_with_at_least_32_characters_random_access_secret
JWT_ACCESS_EXPIRES_IN=1d
JWT_REFRESH_SECRET=replace_with_at_least_32_characters_random_refresh_secret
JWT_REFRESH_EXPIRES_IN=7d

# 3. Frontend & thời hạn token
ACTIVATION_EXPIRES_HOURS=48
FRONTEND_URL=http://localhost:5173
OTP_EXPIRES_MINUTES=10

# 4. Cấu hình gửi Email (chọn 1 trong các kênh bên dưới)
# Kênh A: Gmail SMTP (dùng App Password 16 ký tự cho môi trường local/VPS mở cổng 587/465)
SMTP_SERVICE=gmail
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM=SmileCare Dental Clinic <no-reply@smilecare.vn>

# Kênh B: HTTPS Email API (khuyến nghị trên Render Free / cloud chặn cổng SMTP)
BREVO_API_KEY=
RESEND_API_KEY=
MAIL_WEBHOOK_URL=
```

> **Mẹo:** Ở môi trường `development`, nếu bạn chưa cấu hình email (`BREVO_API_KEY`, `RESEND_API_KEY`, `MAIL_WEBHOOK_URL` hoặc `SMTP_USER`/`SMTP_PASS`), hệ thống vẫn hoạt động bình thường và sẽ **in mã OTP / liên kết kích hoạt ra console của Backend**.

### Bước 5: Khởi tạo dữ liệu mẫu (Tùy chọn)
Nạp sẵn tài khoản mẫu cho 4 vai trò, lịch trực bác sĩ cả tuần và lịch hẹn mẫu:

```bash
npm run db:seed
```

Nếu muốn xóa toàn bộ dữ liệu thử nghiệm và chỉ giữ lại duy nhất 1 tài khoản Quản trị viên (`admin@smilecare.vn` / `123456`) để tự tạo dữ liệu từ đầu:

```bash
npm run db:clear
```

### Bước 6: Khởi chạy chương trình

#### Chế độ Development (khuyến nghị khi lập trình)
Chạy song song cả Backend (`:5000`) và Frontend (`:5173`) từ thư mục gốc:

```bash
npm run dev
```

Hoặc mở 2 terminal chạy riêng từng phần:
```bash
npm run dev:server   # Backend API: http://localhost:5000
npm run dev:client   # Frontend Vite: http://localhost:5173
```

Sau khi khởi động:
- Truy cập giao diện web tại: **http://localhost:5173**
- Kiểm tra sức khỏe Backend & DB tại: **http://localhost:5000/health**

#### Chế độ Production (Build & Start)
Build mã nguồn TypeScript (Backend) và Vite bundle (Frontend):

```bash
npm run build
```

Khởi chạy server Production (Express sẽ phục vụ đồng thời API và giao diện tĩnh tại `client/dist`):

```bash
npm run start --prefix server
```

*(Đảm bảo `NODE_ENV=production` và `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` đã được thiết lập đủ mạnh trong `server/.env`.)*

---

## 8. Tài Khoản Mẫu (Seed Data) & Kiểm Thử

### Tài khoản mặc định sau khi chạy `npm run db:seed`
Tất cả tài khoản mẫu đều có mật khẩu mặc định là **`123456`**:

| Vai trò | Họ tên | Email / SĐT đăng nhập | Ghi chú |
| :--- | :--- | :--- | :--- |
| **ADMIN** | Lê Minh Tuấn (Admin) | `admin@smilecare.vn` / `0904444444` | Tài khoản quản trị duy nhất được giữ lại khi chạy `db:clear` |
| **RECEPTIONIST** | Trần Thị Thu Thảo | `thao.reception@smilecare.vn` / `0902222222` | Nhân sự lễ tân (`LT-01`) |
| **DENTIST** | ThS. BS. Nguyễn Hoàng Nam | `nam.dentist@smilecare.vn` / `0903333333` | Chuyên gia Chỉnh nha & Implant (`BS-01`) |
| **DENTIST** | BS. CKI. Lê Thị Mai Phương | `phuong.dentist@smilecare.vn` / `0903333334` | Nha khoa Thẩm mỹ & Răng sứ (`BS-02`) |
| **DENTIST** | ThS. BS. Trần Quốc Dũng | `dung.dentist@smilecare.vn` / `0903333335` | Tiểu phẫu & Nha chu (`BS-03`) |
| **DENTIST** | BS. Đặng Hồng Phúc | `phuc.dentist@smilecare.vn` / `0903333336` | Nha khoa Tổng quát (`BS-04`) |
| **DENTIST** *(Pending)* | Nguyễn Văn Tiến | `tien.dentist@smilecare.vn` / `0901234505` | Trạng thái `PENDING_ACTIVATION` để test luồng kích hoạt |
| **PATIENT** | Phạm Lê Mạnh | `phamlemanh07022005@gmail.com` / `0799079636` | Kèm 2 lịch hẹn mẫu (`CONFIRMED` & `COMPLETED`) |

### Chạy bộ kiểm thử tự động (Tests)
Dự án có bộ test tích hợp mô phỏng cho các luồng bảo mật, RBAC, chống double-booking, FDI Odontogram, hoàn tất phiên khám và gửi email hóa đơn:

```bash
npm test --prefix server
```

---

## 9. Tài Liệu Tham Khảo Nội Bộ

- [Kiến trúc hệ thống & Quy trình nghiệp vụ](docs/architecture_and_workflow.md)
- [Đặc tả API Lịch hẹn & Hàng chờ](docs/appointments_and_queue_api.md)
