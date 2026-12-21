import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { env } from '../src/config/env';
import { pool } from '../src/database/db';
import { authenticateJWT, authorizeRoles } from '../src/middlewares/auth.middleware';
import { authService } from '../src/modules/auth/auth.service';
import { invoiceController } from '../src/modules/invoices/invoice.controller';
import { invoiceService } from '../src/modules/invoices/invoice.service';
import { appointmentService } from '../src/modules/appointments/appointment.service';
import { appointmentController } from '../src/modules/appointments/appointment.controller';
import {
  odontogramService,
  isValidFdiToothNumber,
  normalizeToothSurface,
} from '../src/modules/odontograms/odontogram.service';
import { encounterService } from '../src/modules/encounters/encounter.service';
import { treatmentPlanService } from '../src/modules/treatments/treatment-plan.service';
import { mailService } from '../src/shared/mail.service';

function createMockRes() {
  const res: any = {
    statusCode: 200,
    body: null,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: any) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

test('1. Rejects mock tokens and enforces active user status in authenticateJWT', async () => {
  const originalExecute = pool.execute.bind(pool);
  try {
    // a) mock_token_for_admin must be rejected with 401
    const reqMock: any = { headers: { authorization: 'Bearer mock_token_for_admin' } };
    const resMock = createMockRes();
    let nextCalled = false;
    await authenticateJWT(reqMock, resMock, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(resMock.statusCode, 401);

    // b) Valid JWT for SUSPENDED user must be rejected with 403
    const validJwt = jwt.sign({ id: 99, role: 'ADMIN', fullName: 'Test' }, env.JWT.ACCESS_SECRET, {
      algorithm: 'HS256',
      expiresIn: '1h',
    });

    (pool as any).execute = async () => [
      [{ id: 99, email: 'a@test.vn', phone: '0900000000', full_name: 'Test', status: 'SUSPENDED', role_code: 'ADMIN' }],
      [],
    ];
    const reqSusp: any = { headers: { authorization: `Bearer ${validJwt}` } };
    const resSusp = createMockRes();
    await authenticateJWT(reqSusp, resSusp, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(resSusp.statusCode, 403);

    // c) Valid JWT for ACTIVE user succeeds and populates req.user
    (pool as any).execute = async () => [
      [{ id: 99, email: 'a@test.vn', phone: '0900000000', full_name: 'Test Active', status: 'ACTIVE', role_code: 'ADMIN' }],
      [],
    ];
    const reqOk: any = { headers: { authorization: `Bearer ${validJwt}` } };
    const resOk = createMockRes();
    await authenticateJWT(reqOk, resOk, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);
    assert.equal(reqOk.user.id, 99);
    assert.equal(reqOk.user.role, 'ADMIN');
  } finally {
    (pool as any).execute = originalExecute;
  }
});

test('2. Rejects DEMO-ACTIVATE-TOKEN-2026, demo_*, mock_*, used, and expired tokens', async () => {
  const originalGetConnection = pool.getConnection.bind(pool);
  try {
    let mockMode: 'missing' | 'used' | 'expired' = 'missing';
    (pool as any).getConnection = async () => ({
      beginTransaction: async () => {},
      commit: async () => {},
      rollback: async () => {},
      release: () => {},
      execute: async (sql: string) => {
        if (sql.includes('FROM user_tokens')) {
          if (mockMode === 'missing') return [[], []];
          if (mockMode === 'used') {
            return [
              [
                {
                  token_id: 1,
                  user_id: 5,
                  expires_at: new Date(Date.now() + 3600000),
                  used_at: new Date(),
                  email: 'doc@smilecare.vn',
                  full_name: 'BS Test',
                  role_code: 'DENTIST',
                },
              ],
              [],
            ];
          }
          return [
            [
              {
                token_id: 1,
                user_id: 5,
                expires_at: new Date(Date.now() - 3600000),
                used_at: null,
                email: 'doc@smilecare.vn',
                full_name: 'BS Test',
                role_code: 'DENTIST',
              },
            ],
            [],
          ];
        }
        return [[], []];
      },
    });

    for (const demoToken of ['DEMO-ACTIVATE-TOKEN-2026', 'demo_1234567890', 'mock_1234567890']) {
      mockMode = 'missing';
      await assert.rejects(
        () => authService.activateAccount(demoToken, 'secret123'),
        /Mã kích hoạt không tồn tại/
      );
    }

    mockMode = 'used';
    await assert.rejects(
      () => authService.activateAccount('real_token_123456', 'secret123'),
      /đã được sử dụng/
    );

    mockMode = 'expired';
    await assert.rejects(
      () => authService.activateAccount('real_token_123456', 'secret123'),
      /đã hết hạn/
    );
  } finally {
    (pool as any).getConnection = originalGetConnection;
  }
});

test('3. Enforces invoice RBAC and prevents PATIENT IDOR on GET /api/invoices/:id', async () => {
  const originalExecute = pool.execute.bind(pool);
  const originalGetInvoiceById = invoiceService.getInvoiceById.bind(invoiceService);

  try {
    // Role guard check: DENTIST cannot list invoices
    const dentistRes = createMockRes();
    let passed = false;
    authorizeRoles('RECEPTIONIST', 'ADMIN')(
      { user: { id: 3, role: 'DENTIST', fullName: 'BS' } } as any,
      dentistRes,
      () => {
        passed = true;
      }
    );
    assert.equal(passed, false);
    assert.equal(dentistRes.statusCode, 403);

    // Mock invoice belonging to patient_id = 10
    (invoiceService as any).getInvoiceById = async (id: number) => ({
      id,
      patient_id: 10,
      invoice_number: 'INV-202612-001',
    });

    // PATIENT with patient_id = 20 tries to read invoice of patient_id = 10 -> 403
    (pool as any).execute = async () => [[{ id: 20 }], []];
    const reqOther: any = { params: { id: '1' }, user: { id: 2, role: 'PATIENT' } };
    const resOther = createMockRes();
    await invoiceController.getInvoiceById(reqOther, resOther);
    assert.equal(resOther.statusCode, 403);

    // PATIENT with patient_id = 10 reads own invoice -> 200
    (pool as any).execute = async () => [[{ id: 10 }], []];
    const reqOwner: any = { params: { id: '1' }, user: { id: 1, role: 'PATIENT' } };
    const resOwner = createMockRes();
    await invoiceController.getInvoiceById(reqOwner, resOwner);
    assert.equal(resOwner.statusCode, 200);
    assert.equal(resOwner.body.data.id, 1);
  } finally {
    (pool as any).execute = originalExecute;
    (invoiceService as any).getInvoiceById = originalGetInvoiceById;
  }
});

test('4. Enforces appointment RBAC & ownership for Dentist and Patient', async () => {
  const originalGetConnection = pool.getConnection.bind(pool);
  try {
    (pool as any).getConnection = async () => ({
      beginTransaction: async () => {},
      commit: async () => {},
      rollback: async () => {},
      release: () => {},
      execute: async (sql: string) => {
        if (sql.includes('FROM appointments')) {
          return [
            [
              {
                id: 7,
                patient_id: 10,
                dentist_id: 1,
                appointment_date: '2026-12-20',
                start_time: '09:00:00',
                status: 'CONFIRMED',
              },
            ],
            [],
          ];
        }
        if (sql.includes('FROM dentists WHERE user_id')) {
          // Logged in dentist has dentist_id = 2 (NOT 1)
          return [[{ id: 2 }], []];
        }
        if (sql.includes('FROM patients WHERE user_id')) {
          // Logged in patient has patient_id = 99 (NOT 10)
          return [[{ id: 99 }], []];
        }
        return [[], []];
      },
    });

    // Dentist 2 cannot cancel Dentist 1's appointment -> 403 via controller
    const reqDentist: any = {
      params: { id: '7' },
      body: { status: 'CANCELLED', reason: 'test' },
      user: { id: 30, role: 'DENTIST', fullName: 'BS Khác' },
    };
    const resDentist = createMockRes();
    await appointmentController.updateStatus(reqDentist, resDentist);
    assert.equal(resDentist.statusCode, 403);

    // Patient 99 cannot reschedule Patient 10's appointment -> 403
    const reqPatient: any = {
      params: { id: '7' },
      body: { appointmentDate: '2026-12-21', startTime: '10:00' },
      user: { id: 99, role: 'PATIENT', fullName: 'BN Khác' },
    };
    const resPatient = createMockRes();
    await appointmentController.reschedule(reqPatient, resPatient);
    assert.equal(resPatient.statusCode, 403);

    // Dentist cannot call reschedule at all
    const resDentistResched = createMockRes();
    let passed = false;
    authorizeRoles('PATIENT', 'RECEPTIONIST', 'ADMIN')(
      { user: { id: 30, role: 'DENTIST', fullName: 'BS' } } as any,
      resDentistResched,
      () => {
        passed = true;
      }
    );
    assert.equal(passed, false);
    assert.equal(resDentistResched.statusCode, 403);
  } finally {
    (pool as any).getConnection = originalGetConnection;
  }
});

test('5. Validates JWT config & .env strength (no weak placeholder secrets)', () => {
  assert.ok(env.JWT.ACCESS_SECRET.length >= 32, 'JWT_ACCESS_SECRET must be >= 32 chars');
  assert.ok(env.JWT.REFRESH_SECRET.length >= 32, 'JWT_REFRESH_SECRET must be >= 32 chars');
  assert.notEqual(env.JWT.ACCESS_SECRET, 'smilecare_access_secret_2026');
  assert.notEqual(env.JWT.REFRESH_SECRET, 'smilecare_refresh_secret_2026');
});

test('6. Prevents concurrent double-booking for the same dentist & slot and rejects past dates', async () => {
  const originalGetConnection = pool.getConnection.bind(pool);
  try {
    // Simulate serialized dentist row lock & shared appointments store
    const storedAppointments: Array<{
      id: number;
      appointment_code: string;
      dentist_id: number;
      patient_id: number;
      appointment_date: string;
      start_time: string;
      end_time: string;
      status: string;
    }> = [];
    let dentistLocked = false;
    const lockWaiters: Array<() => void> = [];

    const acquireDentistLock = async () => {
      while (dentistLocked) {
        await new Promise<void>((resolve) => lockWaiters.push(resolve));
      }
      dentistLocked = true;
    };

    const releaseDentistLock = () => {
      dentistLocked = false;
      const next = lockWaiters.shift();
      if (next) next();
    };

    (pool as any).getConnection = async () => {
      let holdsLock = false;
      return {
        beginTransaction: async () => {},
        commit: async () => {
          if (holdsLock) {
            holdsLock = false;
            releaseDentistLock();
          }
        },
        rollback: async () => {
          if (holdsLock) {
            holdsLock = false;
            releaseDentistLock();
          }
        },
        release: () => {
          if (holdsLock) {
            holdsLock = false;
            releaseDentistLock();
          }
        },
        execute: async (sql: string, params: any[] = []) => {
          if (sql.includes('FROM patients WHERE user_id')) {
            return [[{ id: params[0] }], []];
          }
          if (sql.includes('FROM dentists WHERE id = ?') && sql.includes('FOR UPDATE')) {
            await acquireDentistLock();
            holdsLock = true;
            return [[{ id: 1, is_active: 1 }], []];
          }
          if (sql.includes('FROM services WHERE id')) {
            return [[{ duration_minutes: 30, name: 'Khám tổng quát', price: 200000 }], []];
          }
          if (sql.includes('FROM dentist_time_offs')) {
            return [[], []];
          }
          if (sql.includes('FROM dentist_schedules')) {
            return [[{ start_time: '08:00:00', end_time: '17:30:00', is_active: 1 }], []];
          }
          if (sql.includes('FROM appointments') && sql.includes('WHERE dentist_id = ?')) {
            const [dentistId, dateStr, endSql, startSql] = params;
            const overlaps = storedAppointments.filter(
              (a) =>
                a.dentist_id === dentistId &&
                a.appointment_date === dateStr &&
                a.status !== 'CANCELLED' &&
                a.start_time < endSql &&
                a.end_time > startSql
            );
            return [overlaps, []];
          }
          if (sql.includes('FROM appointments') && sql.includes('WHERE patient_id = ?')) {
            return [[], []];
          }
          if (sql.startsWith('INSERT INTO appointments')) {
            const [code, patientId, dentistId, , dateStr, startSql, endSql, status] = params;
            const id = storedAppointments.length + 1;
            storedAppointments.push({
              id,
              appointment_code: code,
              dentist_id: dentistId,
              patient_id: patientId,
              appointment_date: dateStr,
              start_time: startSql,
              end_time: endSql,
              status,
            });
            return [{ insertId: id }, []];
          }
          return [[], []];
        },
      };
    };

    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 3);
    // Ensure Monday-Saturday
    if (futureDate.getDay() === 0) futureDate.setDate(futureDate.getDate() + 1);
    const futureStr = `${futureDate.getFullYear()}-${String(futureDate.getMonth() + 1).padStart(2, '0')}-${String(futureDate.getDate()).padStart(2, '0')}`;

    const [res1, res2] = await Promise.allSettled([
      appointmentService.bookAppointment(
        { id: 101, role: 'PATIENT', fullName: 'Bệnh nhân 1' },
        { dentistId: 1, serviceId: 1, appointmentDate: futureStr, startTime: '09:00' }
      ),
      appointmentService.bookAppointment(
        { id: 102, role: 'PATIENT', fullName: 'Bệnh nhân 2' },
        { dentistId: 1, serviceId: 1, appointmentDate: futureStr, startTime: '09:00' }
      ),
    ]);

    const fulfilled = [res1, res2].filter((r) => r.status === 'fulfilled');
    const rejected = [res1, res2].filter((r) => r.status === 'rejected') as PromiseRejectedResult[];

    assert.equal(fulfilled.length, 1, 'Exactly one concurrent booking should succeed');
    assert.equal(rejected.length, 1, 'Second concurrent booking must be rejected');
    assert.match(rejected[0].reason.message, /đã có bệnh nhân khác đặt|trùng lịch/);
    assert.equal(storedAppointments.length, 1);

    // Past date must be rejected
    await assert.rejects(
      () =>
        appointmentService.bookAppointment(
          { id: 103, role: 'PATIENT', fullName: 'Bệnh nhân 3' },
          { dentistId: 1, serviceId: 1, appointmentDate: '2020-01-01', startTime: '09:00' }
        ),
      /quá khứ/
    );
  } finally {
    (pool as any).getConnection = originalGetConnection;
  }
});

test('7. Returns full-week available slots (Mon-Sun) when schedule rows are missing, and blocks explicitly deactivated days', async () => {
  const originalExecute = pool.execute.bind(pool);
  try {
    let deactivatedSunday = false;

    (pool as any).execute = async (sql: string, params: any[] = []) => {
      if (sql.includes('FROM dentists WHERE id = ?')) {
        return [[{ id: 1 }], []];
      }
      if (sql.includes('FROM dentist_time_offs')) {
        return [[], []];
      }
      if (sql.includes('FROM dentist_schedules')) {
        const dayOfWeek = params[1];
        if (deactivatedSunday && dayOfWeek === 0) {
          return [[{ start_time: '08:00:00', end_time: '17:30:00', slot_duration_minutes: 30, is_active: 0 }], []];
        }
        // Simulate dentist without explicit rows in dentist_schedules
        return [[], []];
      }
      if (sql.includes('FROM services WHERE id')) {
        return [[{ duration_minutes: 30 }], []];
      }
      if (sql.includes('FROM appointments')) {
        return [[], []];
      }
      return [[], []];
    };

    // Check 7 consecutive future days (including Sunday)
    for (let offset = 1; offset <= 7; offset++) {
      const d = new Date();
      d.setDate(d.getDate() + offset);
      const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const slots = await appointmentService.getAvailableSlots(1, dateStr, 1);
      assert.ok(slots.length > 0, `Expected available slots on ${dateStr}`);
      assert.ok(slots.some((s) => s.isAvailable), `Expected bookable slots on ${dateStr}`);
    }

    // Explicitly deactivated Sunday should return []
    deactivatedSunday = true;
    const sunday = new Date();
    sunday.setDate(sunday.getDate() + ((7 - sunday.getDay()) % 7 || 7));
    const sundayStr = `${sunday.getFullYear()}-${String(sunday.getMonth() + 1).padStart(2, '0')}-${String(sunday.getDate()).padStart(2, '0')}`;
    const blockedSlots = await appointmentService.getAvailableSlots(1, sundayStr, 1);
    assert.equal(blockedSlots.length, 0);
  } finally {
    (pool as any).execute = originalExecute;
  }
});

test('8. Odontogram validates FDI tooth numbers, surfaces, and enforces PATIENT ownership', async () => {
  assert.equal(isValidFdiToothNumber(11), true);
  assert.equal(isValidFdiToothNumber(48), true);
  assert.equal(isValidFdiToothNumber(55), true);
  assert.equal(isValidFdiToothNumber(85), true);
  assert.equal(isValidFdiToothNumber(19), false);
  assert.equal(isValidFdiToothNumber(99), false);

  assert.equal(normalizeToothSurface('m-o-x-d-m'), 'MOD');
  assert.equal(normalizeToothSurface('xyz'), null);

  await assert.rejects(
    () =>
      odontogramService.savePatientOdontogram(1, {
        teeth: [{ toothNumber: 19, conditionCode: 'CARIES' }],
      }),
    /Số răng FDI không hợp lệ/
  );

  const originalExecute = pool.execute.bind(pool);
  try {
    (pool as any).execute = async (sql: string) => {
      if (sql.includes('FROM patients')) {
        return [[{ id: 1, user_id: 200, patient_code: 'BN-01', full_name: 'Patient A' }], []];
      }
      return [[], []];
    };

    await assert.rejects(
      () =>
        odontogramService.getPatientOdontogram(1, {
          id: 999,
          role: 'PATIENT',
          fullName: 'Other Patient',
        }),
      (err: any) => err.statusCode === 403
    );
  } finally {
    (pool as any).execute = originalExecute;
  }
});

test('9. Encounter completion requires diagnosis and treatment plan auto-completes when all active sessions finish', async () => {
  await assert.rejects(
    () => encounterService.completeEncounter(1, 1, false, { diagnosis: '   ' }),
    /Chẩn đoán xác định là bắt buộc/
  );

  const originalGetConnection = pool.getConnection.bind(pool);
  const originalQuery = pool.query.bind(pool);
  let planStatusUpdatedTo: string | null = null;
  let totalCostUpdatedTo: number | null = null;

  try {
    (pool as any).getConnection = async () => ({
      beginTransaction: async () => {},
      commit: async () => {},
      rollback: async () => {},
      release: () => {},
      execute: async (sql: string, params: any[] = []) => {
        if (sql.includes('FROM treatment_plan_sessions s')) {
          return [[{ id: 10, dentist_id: 7 }], []];
        }
        if (sql.includes('SELECT id, status, estimated_cost FROM treatment_plan_sessions')) {
          return [
            [
              { id: 10, status: 'COMPLETED', estimated_cost: 500000 },
              { id: 11, status: 'COMPLETED', estimated_cost: 1500000 },
              { id: 12, status: 'SKIPPED', estimated_cost: 900000 },
            ],
            [],
          ];
        }
        if (sql.includes('SELECT status FROM treatment_plans')) {
          return [[{ status: 'ACTIVE' }], []];
        }
        if (sql.includes('UPDATE treatment_plans')) {
          totalCostUpdatedTo = params[0];
          planStatusUpdatedTo = params[1];
          return [{ affectedRows: 1 }, []];
        }
        return [{ affectedRows: 1 }, []];
      },
    });

    (pool as any).query = async (sql: string) => {
      if (sql.includes('FROM treatment_plans tp')) {
        return [
          [
            {
              id: 5,
              plan_code: 'PD-2026-0005',
              patient_id: 1,
              dentist_id: 7,
              status: planStatusUpdatedTo || 'COMPLETED',
              total_estimated_cost: totalCostUpdatedTo ?? 2000000,
            },
          ],
          [],
        ];
      }
      if (sql.includes('FROM treatment_plan_sessions s')) {
        return [
          [
            { id: 10, plan_id: 5, session_number: 1, status: 'COMPLETED', estimated_cost: 500000 },
            { id: 11, plan_id: 5, session_number: 2, status: 'COMPLETED', estimated_cost: 1500000 },
            { id: 12, plan_id: 5, session_number: 3, status: 'SKIPPED', estimated_cost: 900000 },
          ],
          [],
        ];
      }
      return [[], []];
    };

    const updatedPlan = await treatmentPlanService.updateSession(5, 10, 7, false, {
      status: 'COMPLETED',
    });

    assert.equal(totalCostUpdatedTo, 2000000);
    assert.equal(planStatusUpdatedTo, 'COMPLETED');
    assert.equal(updatedPlan.progressPercent, 100);
    assert.equal(updatedPlan.completedSessions, 2);
    assert.equal(updatedPlan.totalSessions, 2);
  } finally {
    (pool as any).getConnection = originalGetConnection;
    (pool as any).query = originalQuery;
  }
});

test('10. Sends Gmail notification to patient when Doctor or Receptionist books an appointment', async () => {
  const originalGetConnection = pool.getConnection.bind(pool);
  const originalExecute = pool.execute.bind(pool);
  const originalSendEmail = mailService.sendAppointmentNotificationEmail.bind(mailService);

  const sentPayloads: any[] = [];
  const d = new Date();
  d.setDate(d.getDate() + 2);
  const futureDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  try {
    (mailService as any).sendAppointmentNotificationEmail = async (payload: any) => {
      sentPayloads.push(payload);
      return { sent: true, mode: 'smtp' };
    };

    (pool as any).getConnection = async () => ({
      beginTransaction: async () => {},
      commit: async () => {},
      rollback: async () => {},
      release: () => {},
      execute: async (sql: string) => {
        if (sql.includes('FROM dentists WHERE id')) return [[{ id: 1, is_active: 1 }], []];
        if (sql.includes('FROM services WHERE id')) return [[{ duration_minutes: 30, name: 'Điều trị tủy', price: 1500000 }], []];
        if (sql.includes('FROM dentist_time_offs')) return [[], []];
        if (sql.includes('FROM dentist_schedules')) return [[{ start_time: '08:00:00', end_time: '17:30:00', is_active: 1 }], []];
        if (sql.includes('FROM appointments')) return [[], []];
        if (sql.includes('INSERT INTO appointments')) return [{ insertId: 777 }, []];
        return [{ affectedRows: 1 }, []];
      },
    });

    (pool as any).execute = async (sql: string) => {
      if (sql.includes('FROM appointments a')) {
        return [
          [
            {
              appointment_code: 'LH-20261215-ABC123',
              appointment_date: futureDate,
              start_time: '09:30:00',
              end_time: '10:00:00',
              notes: 'Tái khám buổi 2',
              patient_name: 'Phạm Lê Mạnh',
              patient_email: 'benhnhan@gmail.com',
              dentist_name: 'ThS. BS. Nguyễn Hoàng Nam',
              dentist_specialty: 'Implant',
              room_number: 'Phòng 201',
              service_name: 'Điều trị tủy',
            },
          ],
          [],
        ];
      }
      return [[], []];
    };

    const docRes = await appointmentService.bookAppointment(
      { id: 10, role: 'DENTIST', fullName: 'ThS. BS. Nguyễn Hoàng Nam' },
      { dentistId: 1, serviceId: 10, appointmentDate: futureDate, startTime: '09:30', patientId: 1, bookingNotes: 'Tái khám buổi 2' }
    );

    const recRes = await appointmentService.bookAppointment(
      { id: 2, role: 'RECEPTIONIST', fullName: 'Trần Thị Thu Thảo' },
      { dentistId: 1, serviceId: 10, appointmentDate: futureDate, startTime: '10:30', patientId: 1 }
    );

    assert.equal(docRes.emailNotification.sent, true);
    assert.equal(recRes.emailNotification.sent, true);
    assert.equal(sentPayloads.length, 2);
    assert.equal(sentPayloads[0].toEmail, 'benhnhan@gmail.com');
    assert.equal(sentPayloads[0].eventType, 'CREATED');
    assert.match(sentPayloads[0].scheduledByLabel, /^Bác sĩ/);
    assert.match(sentPayloads[1].scheduledByLabel, /^Lễ tân/);
  } finally {
    (pool as any).getConnection = originalGetConnection;
    (pool as any).execute = originalExecute;
    (mailService as any).sendAppointmentNotificationEmail = originalSendEmail;
  }
});

test('11. Auto-creates invoice from appointment service / treatments when completing encounter and emails QR invoice to patient Gmail', async () => {
  const originalGetConnection = pool.getConnection.bind(pool);
  const originalExecute = pool.execute.bind(pool);
  const originalSendInvoiceEmail = mailService.sendInvoiceEmail.bind(mailService);

  const invoiceEmailPayloads: any[] = [];
  let createdInvoiceAmount = 0;

  try {
    (mailService as any).sendInvoiceEmail = async (payload: any) => {
      invoiceEmailPayloads.push(payload);
      return { sent: true, mode: 'brevo' };
    };

    (pool as any).getConnection = async () => ({
      beginTransaction: async () => {},
      commit: async () => {},
      rollback: async () => {},
      release: () => {},
      execute: async (sql: string, params: any[] = []) => {
        if (sql.includes('SELECT id, appointment_id, dentist_id, status FROM encounters')) {
          return [[{ id: 55, appointment_id: 12, dentist_id: 3, status: 'IN_PROGRESS' }], []];
        }
        if (sql.includes('FROM encounters e') && sql.includes('LEFT JOIN appointments a')) {
          return [
            [
              {
                id: 55,
                patient_id: 88,
                appointment_id: 12,
                status: 'COMPLETED',
                appointment_service_id: 7,
                appointment_service_name: 'Tẩy trắng răng Laser',
                appointment_service_price: 2500000,
              },
            ],
            [],
          ];
        }
        if (sql.includes('SELECT id FROM invoices WHERE encounter_id')) {
          return [[], []];
        }
        if (sql.includes('FROM treatments') && sql.includes("status = 'COMPLETED'")) {
          return [[], []];
        }
        if (sql.includes('INSERT INTO treatments')) {
          return [{ insertId: 901 }, []];
        }
        if (sql.includes('INSERT INTO invoices')) {
          createdInvoiceAmount = Number(params[3]);
          return [{ insertId: 500 }, []];
        }
        return [{ affectedRows: 1 }, []];
      },
    });

    let invoiceCreatedYet = false;
    (pool as any).execute = async (sql: string) => {
      if (sql.includes('SELECT id FROM invoices WHERE encounter_id = ? AND status !=')) {
        if (!invoiceCreatedYet) {
          invoiceCreatedYet = true;
          return [[], []];
        }
        return [[{ id: 500 }], []];
      }
      if (sql.includes('FROM invoices i') && sql.includes('COALESCE(NULLIF(TRIM(p.email)')) {
        return [
          [
            {
              id: 500,
              invoice_number: 'INV-202612-055AB12',
              patient_code: 'BN-2026-0088',
              patient_name: 'Nguyễn Thị Hoa',
              patient_email: 'hoa.patient@gmail.com',
              diagnosis: 'Răng xỉn màu ngoại sinh',
              dentist_name: 'ThS. BS. Nguyễn Hoàng Nam',
              subtotal: 2500000,
              discount_amount: 0,
              total_amount: 2500000,
              paid_amount: 0,
              status: 'PENDING',
            },
          ],
          [],
        ];
      }
      if (sql.includes('FROM invoices i')) {
        return [
          [
            {
              id: 500,
              invoice_number: 'INV-202612-055AB12',
              patient_id: 88,
              encounter_id: 55,
              subtotal: 2500000,
              discount_amount: 0,
              total_amount: 2500000,
              paid_amount: 0,
              status: 'PENDING',
              patient_code: 'BN-2026-0088',
              patient_name: 'Nguyễn Thị Hoa',
              patient_phone: '0909123456',
            },
          ],
          [],
        ];
      }
      if (sql.includes('FROM invoice_items ii')) {
        return [
          [
            {
              id: 1,
              description: 'Tẩy trắng răng Laser',
              quantity: 1,
              unit_price: 2500000,
              total_amount: 2500000,
              tooth_code: null,
              tooth_surface: null,
            },
          ],
          [],
        ];
      }
      if (sql.includes('FROM payments p')) {
        return [[], []];
      }
      if (sql.includes('FROM encounters e')) {
        return [
          [
            {
              id: 55,
              patient_id: 88,
              dentist_id: 3,
              status: 'COMPLETED',
              diagnosis: 'Răng xỉn màu ngoại sinh',
              patient_code: 'BN-2026-0088',
              patient_name: 'Nguyễn Thị Hoa',
              dentist_name: 'ThS. BS. Nguyễn Hoàng Nam',
            },
          ],
          [],
        ];
      }
      if (sql.includes('FROM invoices WHERE encounter_id')) {
        return [[{ id: 500, invoice_number: 'INV-202612-055AB12', total_amount: 2500000, status: 'PENDING' }], []];
      }
      return [[], []];
    };

    const completed = await encounterService.completeEncounter(55, 3, false, {
      diagnosis: 'Răng xỉn màu ngoại sinh',
      completedByUserId: 10,
    });

    assert.equal(createdInvoiceAmount, 2500000);
    assert.ok(completed.invoice, 'Expected auto-created invoice on completed encounter');
    assert.equal(completed.invoiceEmailNotification?.sent, true);
    assert.equal(invoiceEmailPayloads.length, 1);
    assert.equal(invoiceEmailPayloads[0].toEmail, 'hoa.patient@gmail.com');
    assert.equal(invoiceEmailPayloads[0].totalAmount, 2500000);
    assert.equal(invoiceEmailPayloads[0].items[0].description, 'Tẩy trắng răng Laser');
  } finally {
    (pool as any).getConnection = originalGetConnection;
    (pool as any).execute = originalExecute;
    (mailService as any).sendInvoiceEmail = originalSendInvoiceEmail;
  }
});

test('12. Patient reports VietQR transfer and Receptionist confirms full payment -> PAID + receipt email', async () => {
  const originalGetConnection = pool.getConnection.bind(pool);
  const originalExecute = pool.execute.bind(pool);
  const originalSendInvoiceEmail = mailService.sendInvoiceEmail.bind(mailService);

  let invoiceStatus = 'PENDING';
  let paidAmount = 500000;
  let insertedPaymentAmount = 0;
  let auditActionLogged: string | null = null;
  const emailPayloads: any[] = [];

  try {
    (mailService as any).sendInvoiceEmail = async (payload: any) => {
      emailPayloads.push(payload);
      return { sent: true, mode: 'brevo' };
    };

    (pool as any).execute = async (sql: string, params: any[] = []) => {
      if (sql.includes('SELECT id FROM patients WHERE user_id = ?')) {
        return params[0] === 999 ? [[{ id: 77 }], []] : [[{ id: 88 }], []];
      }
      if (sql.includes('SELECT id, patient_id, invoice_number, status FROM invoices')) {
        return [[{ id: 600, patient_id: 88, invoice_number: 'INV-202612-600XYZ', status: invoiceStatus }], []];
      }
      if (sql.includes('FROM invoices i') && sql.includes('COALESCE(NULLIF(TRIM(p.email)')) {
        return [
          [
            {
              id: 600,
              invoice_number: 'INV-202612-600XYZ',
              patient_code: 'BN-2026-0088',
              patient_name: 'Nguyễn Thị Hoa',
              patient_email: 'hoa.patient@gmail.com',
              subtotal: 2000000,
              discount_amount: 0,
              total_amount: 2000000,
              paid_amount: paidAmount,
              status: invoiceStatus,
            },
          ],
          [],
        ];
      }
      if (sql.includes('FROM invoices i')) {
        return [
          [
            {
              id: 600,
              invoice_number: 'INV-202612-600XYZ',
              patient_id: 88,
              total_amount: 2000000,
              paid_amount: paidAmount,
              status: invoiceStatus,
              patient_code: 'BN-2026-0088',
              patient_name: 'Nguyễn Thị Hoa',
              patient_phone: '0909123456',
              transfer_reported_ref: 'FT998877',
            },
          ],
          [],
        ];
      }
      if (sql.includes('FROM invoice_items ii')) {
        return [[{ id: 1, description: 'Bọc sứ', quantity: 1, unit_price: 2000000, total_amount: 2000000 }], []];
      }
      if (sql.includes('FROM payments p')) {
        return [[], []];
      }
      return [{ affectedRows: 1 }, []];
    };

    (pool as any).getConnection = async () => ({
      beginTransaction: async () => {},
      commit: async () => {},
      rollback: async () => {},
      release: () => {},
      execute: async (sql: string, params: any[] = []) => {
        if (sql.includes('FROM invoices') && sql.includes('FOR UPDATE')) {
          return [
            [
              {
                id: 600,
                invoice_number: 'INV-202612-600XYZ',
                encounter_id: 55,
                total_amount: 2000000,
                paid_amount: paidAmount,
                status: invoiceStatus,
                transfer_reported_ref: 'FT998877',
              },
            ],
            [],
          ];
        }
        if (sql.includes('INSERT INTO payments')) {
          insertedPaymentAmount = Number(params[1]);
          return [{ insertId: 12 }, []];
        }
        if (sql.includes("UPDATE invoices") && sql.includes("status = 'PAID'")) {
          invoiceStatus = 'PAID';
          paidAmount = 2000000;
          return [{ affectedRows: 1 }, []];
        }
        if (sql.includes('INSERT INTO audit_logs')) {
          auditActionLogged = 'PAYMENT_CONFIRMED';
          return [{ insertId: 1 }, []];
        }
        return [{ affectedRows: 1 }, []];
      },
    });

    // Other patient cannot report transfer (403)
    await assert.rejects(
      () => invoiceService.reportTransferByPatient(600, 999, 'FT111'),
      (err: any) => err.statusCode === 403
    );

    // Owner patient reports transfer
    await invoiceService.reportTransferByPatient(600, 880, 'FT998877');

    // Receptionist clicks "Đã thanh toán" -> pays remaining 1,500,000, marks PAID, audits, emails PAID receipt
    const confirmed = await invoiceService.confirmFullPayment(600, 2, { method: 'TRANSFER' });
    assert.equal(insertedPaymentAmount, 1500000);
    assert.equal(confirmed.status, 'PAID');
    assert.equal(confirmed.paid_amount, 2000000);
    assert.equal(auditActionLogged, 'PAYMENT_CONFIRMED');
    assert.equal(emailPayloads.length, 1);
    assert.equal(emailPayloads[0].status, 'PAID');

    // Confirming an already PAID invoice must reject
    await assert.rejects(
      () => invoiceService.confirmFullPayment(600, 2, { method: 'TRANSFER' }),
      /Đã thanh toán/
    );
  } finally {
    (pool as any).getConnection = originalGetConnection;
    (pool as any).execute = originalExecute;
    (mailService as any).sendInvoiceEmail = originalSendInvoiceEmail;
  }
});
