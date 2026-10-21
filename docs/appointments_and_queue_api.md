# SmileCare — Tài Liệu API Lịch Hẹn & Hàng Chờ (Appointments & Queue)

## 1. Tổng Quan Kiến Trúc Xử Lý

```
                               ┌───────────────────────────────────────────────────┐
                               │             Client (Patient / Staff)              │
                               └─────────────────────────┬─────────────────────────┘
                                                         │
                                        HTTP Request (JWT + Bearer Token)
                                                         │
                                                         ▼
                               ┌───────────────────────────────────────────────────┐
                               │           Auth & RBAC Middleware                  │
                               │  - authenticateJWT                                │
                               │  - authorizeRoles('PATIENT', 'RECEPTIONIST'...)   │
                               └─────────────────────────┬─────────────────────────┘
                                                         │
                     ┌───────────────────────────────────┴───────────────────────────────────┐
                     │                                                                       │
                     ▼                                                                       ▼
    ┌─────────────────────────────────┐                                     ┌─────────────────────────────────┐
    │       AppointmentService        │                                     │          QueueService           │
    ├─────────────────────────────────┤                                     ├─────────────────────────────────┤
    │ 1. Tính toán Slot trống         │                                     │ 1. Tiếp nhận & Check-in         │
    │    - Check ngày nghỉ phép       │                                     │    - Đánh dấu CHECKED_IN        │
    │    - Check ca trực (Shifts)     │                                     │    - Cấp số thứ tự hôm nay      │
    │    - Check thời lượng dịch vụ   │                                     │ 2. Live Queue Board             │
    │ 2. Khóa chống trùng lịch        │                                     │    - WAITING -> CALLED          │
    │    - Transaction + FOR UPDATE   │                                     │    - SERVING -> COMPLETED       │
    │ 3. Dời / Hủy lịch có kiểm tra   │                                     │ 3. Cập nhật tiến độ điều trị    │
    └────────────────┬────────────────┘                                     └────────────────┬────────────────┘
                     │                                                                       │
                     └───────────────────────────────────┬───────────────────────────────────┘
                                                         │
                                                         ▼
                               ┌───────────────────────────────────────────────────┐
                               │             MySQL Connection Pool                 │
                               │   appointments, queue_entries, status_logs        │
                               └───────────────────────────────────────────────────┘
```

---

## 2. Danh Sách Endpoint Lịch Hẹn (`/api/appointments`)

### 2.1. Tra cứu Khung Giờ Trống (Available Slots)
- **Method:** `GET`
- **Path:** `/api/appointments/available-slots`
- **Quyền hạn:** Công khai (Bất kỳ ai cũng có thể tra cứu để chọn giờ đặt)
- **Query Params:**
  - `dentistId` (number, bắt buộc): ID của bác sĩ
  - `date` (string, YYYY-MM-DD, bắt buộc): Ngày khám dự kiến
  - `serviceId` (number, tùy chọn): ID dịch vụ để tính đúng thời lượng (ví dụ: Trám răng 30p, Cấy Implant 90p)
- **Response mẫu:**
```json
{
  "success": true,
  "message": "Lấy danh sách khung giờ trống thành công",
  "data": [
    { "startTime": "08:00", "endTime": "08:30", "isAvailable": true },
    { "startTime": "08:30", "endTime": "09:00", "isAvailable": false, "reason": "Đã có lịch hẹn" },
    { "startTime": "09:00", "endTime": "09:30", "isAvailable": true }
  ]
}
```

---

### 2.2. Đặt Lịch Hẹn Mới (Book Appointment)
- **Method:** `POST`
- **Path:** `/api/appointments`
- **Quyền hạn:** `PATIENT`, `RECEPTIONIST`, `ADMIN`
- **Cơ chế:** Khóa hàng `FOR UPDATE` trong MySQL Transaction để loại trừ 100% tình trạng hai người cùng đặt một slot cùng lúc (Race condition).
- **Body mẫu (Bệnh nhân tự đặt):**
```json
{
  "dentistId": 1,
  "serviceId": 2,
  "appointmentDate": "2026-10-25",
  "startTime": "09:00",
  "bookingNotes": "Tôi bị ê buốt răng hàm dưới bên trái"
}
```
- **Body mẫu (Lễ tân đặt cho bệnh nhân mới tại quầy):**
```json
{
  "dentistId": 1,
  "serviceId": 2,
  "appointmentDate": "2026-10-25",
  "startTime": "10:30",
  "newPatient": {
    "fullName": "Nguyễn Văn A",
    "phone": "0901234567",
    "gender": "MALE",
    "dob": "1995-08-15"
  }
}
```
- **Response mẫu:**
```json
{
  "success": true,
  "message": "Đặt lịch khám thành công!",
  "data": {
    "id": 12,
    "appointmentCode": "LH-20261025-001",
    "patientId": 5,
    "dentistId": 1,
    "serviceName": "Cạo vôi răng & Đánh bóng",
    "appointmentDate": "2026-10-25",
    "startTime": "09:00",
    "endTime": "09:30",
    "status": "CONFIRMED"
  }
}
```

---

### 2.3. Danh Sách Lịch Hẹn (List Appointments)
- **Method:** `GET`
- **Path:** `/api/appointments`
- **Quyền hạn:** Đã đăng nhập (Bệnh nhân chỉ thấy lịch của mình; Bác sĩ thấy lịch được phân công; Lễ tân/Admin xem toàn bộ)
- **Query Params:** `date`, `startDate`, `endDate`, `dentistId`, `status`, `search`

---

### 2.4. Dời / Đổi Giờ Lịch Hẹn (Reschedule Appointment)
- **Method:** `PUT`
- **Path:** `/api/appointments/:id/reschedule`
- **Body:**
```json
{
  "appointmentDate": "2026-10-26",
  "startTime": "14:00",
  "reason": "Bận việc đột xuất"
}
```

---

### 2.5. Cập Nhật Trạng Thái (Hủy Lịch / Vắng Mặt)
- **Method:** `PATCH`
- **Path:** `/api/appointments/:id/status`
- **Body:**
```json
{
  "status": "CANCELLED",
  "reason": "Bệnh nhân có lịch công tác"
}
```

---

## 3. Danh Sách Endpoint Hàng Chờ & Tiếp Đón (`/api/queue`)

### 3.1. Tiếp Nhận & Check-in (Check-in & Issue Queue Number)
- **Method:** `POST`
- **Path:** `/api/queue/check-in`
- **Quyền hạn:** `RECEPTIONIST`, `ADMIN`
- **Cơ chế:** Tự động tăng số thứ tự trong ngày (`queue_number`) và cập nhật lịch hẹn tương ứng sang trạng thái `CHECKED_IN`.
- **Body:**
```json
{
  "appointmentId": 12,
  "roomNumber": "Phòng 101"
}
```
- **Response:**
```json
{
  "success": true,
  "message": "Tiếp nhận bệnh nhân thành công! Số thứ tự khám: #7",
  "data": {
    "queueId": 7,
    "queueNumber": 7,
    "patientCode": "BN-2026-0005",
    "patientName": "Nguyễn Văn A",
    "status": "WAITING",
    "checkInTime": "2026-10-20T11:20:00.000Z"
  }
}
```

---

### 3.2. Bảng Hàng Chờ Trực Tiếp Hôm Nay (Live Queue Board)
- **Method:** `GET`
- **Path:** `/api/queue/today`
- **Quyền hạn:** `RECEPTIONIST`, `DENTIST`, `ADMIN`
- **Query Params:** `dentistId`, `status`
- **Response:**
```json
{
  "success": true,
  "message": "Lấy danh sách hàng chờ hôm nay thành công",
  "data": {
    "stats": {
      "total": 15,
      "waiting": 4,
      "called": 1,
      "serving": 2,
      "completed": 7,
      "skipped": 1
    },
    "queue": [
      {
        "id": 8,
        "queue_number": 8,
        "status": "SERVING",
        "patient_name": "Trần Thị B",
        "dentist_name": "BS. Lê Văn C",
        "waiting_minutes": 15
      }
    ]
  }
}
```

---

### 3.3. Các Thao Tác Điều Phối Trong Hàng Chờ
- **Gọi vào phòng khám:** `PATCH /api/queue/:id/call`
  - Body: `{ "roomNumber": "Phòng 202" }` -> Chuyển trạng thái sang `CALLED`.
- **Bắt đầu điều trị:** `PATCH /api/queue/:id/start-service` -> Chuyển sang `SERVING` và cập nhật lịch hẹn sang `IN_PROGRESS`.
- **Hoàn tất khám:** `PATCH /api/queue/:id/complete` -> Chuyển sang `COMPLETED` và cập nhật lịch hẹn sang `COMPLETED`.
- **Bỏ qua lượt vắng:** `PATCH /api/queue/:id/skip` -> Chuyển sang `SKIPPED`.
