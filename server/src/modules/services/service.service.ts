import { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { pool } from '../../database/db';

export class ServiceCatalogService {
  // 1. LẤY DANH SÁCH DỊCH VỤ (công khai - bệnh nhân xem)
  async listServices(params: {
    page?: number;
    limit?: number;
    category?: string;
    search?: string;
    isActive?: boolean;
  }) {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 20));
    const offset = (page - 1) * limit;

    let where = 'WHERE 1=1';
    const args: any[] = [];

    if (params.isActive !== undefined) {
      where += ' AND s.is_active = ?';
      args.push(params.isActive ? 1 : 0);
    }
    if (params.category) {
      where += ' AND s.category = ?';
      args.push(params.category);
    }
    if (params.search) {
      where += ' AND (s.name LIKE ? OR s.description LIKE ?)';
      const like = `%${params.search}%`;
      args.push(like, like);
    }

    const [countRows] = await pool.execute<RowDataPacket[]>(
      `SELECT COUNT(*) as total FROM services s ${where}`,
      args
    );
    const total = countRows[0].total;

    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT s.id, s.name, s.category, s.description, s.price, s.duration_minutes,
              s.warranty_months, s.is_active, s.created_at
       FROM services s
       ${where}
       ORDER BY s.category ASC, s.name ASC
       LIMIT ? OFFSET ?`,
      [...args, limit, offset]
    );

    return {
      data: rows,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // 2. LẤY DANH SÁCH CATEGORY (để lọc dịch vụ theo nhóm)
  async getCategories() {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT DISTINCT category, COUNT(*) as service_count
       FROM services
       WHERE is_active = 1
       GROUP BY category
       ORDER BY category ASC`
    );
    return rows;
  }

  // 3. LẤY CHI TIẾT DỊCH VỤ
  async getServiceById(serviceId: number) {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT s.*,
              COUNT(DISTINCT a.id) as total_appointments
       FROM services s
       LEFT JOIN appointments a ON a.service_id = s.id AND a.status != 'CANCELLED'
       WHERE s.id = ?
       GROUP BY s.id
       LIMIT 1`,
      [serviceId]
    );

    if (rows.length === 0) {
      throw new Error('Dịch vụ không tồn tại');
    }
    return rows[0];
  }

  // 4. TẠO DỊCH VỤ MỚI (Admin)
  async createService(data: {
    name: string;
    category: string;
    description?: string;
    price: number;
    durationMinutes: number;
    warrantyMonths?: number;
  }) {
    const [existing] = await pool.execute<RowDataPacket[]>(
      'SELECT id FROM services WHERE name = ? AND category = ? LIMIT 1',
      [data.name, data.category]
    );
    if (existing.length > 0) {
      throw new Error(`Dịch vụ "${data.name}" trong danh mục "${data.category}" đã tồn tại`);
    }

    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO services (name, category, description, price, duration_minutes, warranty_months, is_active)
       VALUES (?, ?, ?, ?, ?, ?, 1)`,
      [
        data.name,
        data.category,
        data.description || null,
        data.price,
        data.durationMinutes,
        data.warrantyMonths || null,
      ]
    );

    return this.getServiceById(result.insertId);
  }

  // 5. CẬP NHẬT DỊCH VỤ (Admin)
  async updateService(
    serviceId: number,
    data: {
      name?: string;
      category?: string;
      description?: string;
      price?: number;
      durationMinutes?: number;
      warrantyMonths?: number;
      isActive?: boolean;
    }
  ) {
    const fields: string[] = [];
    const values: any[] = [];

    if (data.name !== undefined) { fields.push('name = ?'); values.push(data.name); }
    if (data.category !== undefined) { fields.push('category = ?'); values.push(data.category); }
    if (data.description !== undefined) { fields.push('description = ?'); values.push(data.description || null); }
    if (data.price !== undefined) { fields.push('price = ?'); values.push(data.price); }
    if (data.durationMinutes !== undefined) { fields.push('duration_minutes = ?'); values.push(data.durationMinutes); }
    if (data.warrantyMonths !== undefined) { fields.push('warranty_months = ?'); values.push(data.warrantyMonths || null); }
    if (data.isActive !== undefined) { fields.push('is_active = ?'); values.push(data.isActive ? 1 : 0); }

    if (fields.length === 0) throw new Error('Không có dữ liệu để cập nhật');

    fields.push('updated_at = NOW()');
    values.push(serviceId);

    await pool.execute(`UPDATE services SET ${fields.join(', ')} WHERE id = ?`, values);

    return this.getServiceById(serviceId);
  }

  // 6. XÓA MỀM DỊCH VỤ — Chỉ ẩn, không xóa thực sự
  async deleteService(serviceId: number) {
    const [usageCheck] = await pool.execute<RowDataPacket[]>(
      `SELECT COUNT(*) as cnt FROM appointments 
       WHERE service_id = ? AND status IN ('SCHEDULED', 'CONFIRMED', 'WAITING')`,
      [serviceId]
    );
    if (usageCheck[0].cnt > 0) {
      throw new Error('Không thể xóa dịch vụ đang có lịch hẹn đang chờ hoặc đã xác nhận');
    }

    await pool.execute('UPDATE services SET is_active = 0, updated_at = NOW() WHERE id = ?', [serviceId]);
    return { message: 'Đã ẩn dịch vụ thành công' };
  }

  // 7. LẤY DANH SÁCH BÁC SĨ CÓ THỂ THỰC HIỆN DỊCH VỤ
  async getDentistsByService(serviceId: number) {
    // Lấy tất cả bác sĩ đang hoạt động (hệ thống chưa có bảng service-dentist mapping)
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT d.id, d.specialty, d.license_number, d.experience_years,
              u.full_name, u.avatar_url
       FROM dentists d
       JOIN users u ON d.user_id = u.id
       WHERE d.is_active = 1 AND u.status = 'ACTIVE'
       ORDER BY u.full_name ASC`
    );
    return rows;
  }
}

export const serviceCatalogService = new ServiceCatalogService();
