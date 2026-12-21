import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { PublicLayout } from '../layouts/PublicLayout';
import { PortalLayout } from '../layouts/PortalLayout';
import { ProtectedRoute } from './ProtectedRoute';

// Phân hệ A: Website Bệnh Nhân & Auth
import { HomePage } from '../features/patients/HomePage';
import { ServicesPage } from '../features/services/ServicesPage';
import { DentistsPage } from '../features/dentists/DentistsPage';
import { BookingPage } from '../features/appointments/BookingPage';
import { MyAppointmentsPage } from '../features/appointments/MyAppointmentsPage';
import { MyRecordsPage } from '../features/patients/MyRecordsPage';
import { PatientProfilePage } from '../features/patients/PatientProfilePage';
import { LoginPage } from '../features/auth/LoginPage';
import { RegisterPage } from '../features/auth/RegisterPage';
import { ActivatePage } from '../features/auth/ActivatePage';
import { PortalProfilePage } from '../features/auth/PortalProfilePage';

// Phân hệ B: Lễ Tân
import { ReceptionDashboard } from '../features/appointments/ReceptionDashboard';
import { ReceptionQueuePage } from '../features/appointments/ReceptionQueuePage';
import { ReceptionSchedulePage } from '../features/appointments/ReceptionSchedulePage';
import { ReceptionPatientsPage } from '../features/patients/ReceptionPatientsPage';

// Phân hệ C: Bác Sĩ Nha Khoa
import { DentistDashboard } from '../features/dentists/DentistDashboard';
import { DentistOdontogramPage } from '../features/treatments/DentistOdontogramPage';
import { DentistEncountersPage } from '../features/treatments/DentistEncountersPage';
import { DentistTreatmentPlansPage } from '../features/treatments/DentistTreatmentPlansPage';

// Phân hệ D: Quản Trị Phòng Khám
import { AdminDashboard } from '../features/admin/AdminDashboard';
import { AdminStaffPage } from '../features/admin/AdminStaffPage';
import { AdminPatientsPage } from '../features/admin/AdminPatientsPage';
import { AdminServicesPage } from '../features/admin/AdminServicesPage';
import { AdminReportsPage } from '../features/admin/AdminReportsPage';
import { AdminAuditLogsPage } from '../features/admin/AdminAuditLogsPage';
import { BillingInvoicesPage } from '../features/invoices/BillingInvoicesPage';

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      {/* 1. PHÂN HỆ A: WEBSITE BỆNH NHÂN & PUBLIC ROUTES */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/dentists" element={<DentistsPage />} />
        <Route path="/booking" element={<BookingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/activate" element={<ActivatePage />} />

        {/* Lịch hẹn & Hồ sơ bệnh nhân của người dùng đang đăng nhập */}
        <Route
          path="/my-appointments"
          element={
            <ProtectedRoute allowedRoles={['PATIENT']}>
              <MyAppointmentsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/my-records"
          element={
            <ProtectedRoute allowedRoles={['PATIENT']}>
              <MyRecordsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute allowedRoles={['PATIENT']}>
              <PatientProfilePage />
            </ProtectedRoute>
          }
        />
      </Route>

      {/* 2. PHÂN HỆ B: CỔNG LỄ TÂN (RECEPTIONIST PORTAL) */}
      <Route
        path="/reception"
        element={
          <ProtectedRoute allowedRoles={['RECEPTIONIST', 'ADMIN']}>
            <PortalLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<ReceptionDashboard />} />
        <Route path="queue" element={<ReceptionQueuePage />} />
        <Route path="schedule" element={<ReceptionSchedulePage />} />
        <Route path="patients" element={<ReceptionPatientsPage />} />
        <Route path="billing" element={<BillingInvoicesPage />} />
        <Route path="profile" element={<PortalProfilePage />} />
      </Route>

      {/* 3. PHÂN HỆ C: CỔNG BÁC SĨ NHA KHOA (DENTIST PORTAL) */}
      <Route
        path="/dentist"
        element={
          <ProtectedRoute allowedRoles={['DENTIST', 'ADMIN']}>
            <PortalLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DentistDashboard />} />
        <Route path="schedule" element={<DentistDashboard />} />
        <Route path="odontogram" element={<DentistOdontogramPage />} />
        <Route path="encounters" element={<DentistEncountersPage />} />
        <Route path="treatment-plans" element={<DentistTreatmentPlansPage />} />
        <Route path="profile" element={<PortalProfilePage />} />
      </Route>

      {/* 4. PHÂN HỆ D: CỔNG QUẢN TRỊ VIÊN (ADMIN PORTAL) */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['ADMIN']}>
            <PortalLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminDashboard />} />
        <Route path="staff" element={<AdminStaffPage />} />
        <Route path="patients" element={<AdminPatientsPage />} />
        <Route path="services" element={<AdminServicesPage />} />
        <Route path="invoices" element={<BillingInvoicesPage />} />
        <Route path="reports" element={<AdminReportsPage />} />
        <Route path="audit-logs" element={<AdminAuditLogsPage />} />
        <Route path="profile" element={<PortalProfilePage />} />
      </Route>

      {/* Catch-all 404 Route */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};
