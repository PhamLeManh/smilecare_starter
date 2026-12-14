export const FDI_ADULT_UPPER_RIGHT = [18, 17, 16, 15, 14, 13, 12, 11];
export const FDI_ADULT_UPPER_LEFT = [21, 22, 23, 24, 25, 26, 27, 28];
export const FDI_ADULT_LOWER_RIGHT = [48, 47, 46, 45, 44, 43, 42, 41];
export const FDI_ADULT_LOWER_LEFT = [31, 32, 33, 34, 35, 36, 37, 38];

export const FDI_PEDIATRIC_UPPER_RIGHT = [55, 54, 53, 52, 51];
export const FDI_PEDIATRIC_UPPER_LEFT = [61, 62, 63, 64, 65];
export const FDI_PEDIATRIC_LOWER_RIGHT = [85, 84, 83, 82, 81];
export const FDI_PEDIATRIC_LOWER_LEFT = [71, 72, 73, 74, 75];

export const ALL_ADULT_TEETH = [
  ...FDI_ADULT_UPPER_RIGHT,
  ...FDI_ADULT_UPPER_LEFT,
  ...FDI_ADULT_LOWER_RIGHT,
  ...FDI_ADULT_LOWER_LEFT,
];

export const ALL_PEDIATRIC_TEETH = [
  ...FDI_PEDIATRIC_UPPER_RIGHT,
  ...FDI_PEDIATRIC_UPPER_LEFT,
  ...FDI_PEDIATRIC_LOWER_RIGHT,
  ...FDI_PEDIATRIC_LOWER_LEFT,
];

export type ToothConditionCode =
  | 'HEALTHY'
  | 'CARIES'
  | 'PULPITIS'
  | 'FILLED'
  | 'CROWN'
  | 'IMPLANT'
  | 'PERIODONTAL'
  | 'EXTRACTION_INDICATED'
  | 'MISSING';

export const TOOTH_CONDITIONS: Array<{
  code: ToothConditionCode;
  label: string;
  shortLabel: string;
  color: string;
  bgSoft: string;
  textColor: string;
}> = [
  { code: 'HEALTHY', label: 'Bình thường (Khỏe mạnh)', shortLabel: 'OK', color: '#10b981', bgSoft: '#ffffff', textColor: '#0f172a' },
  { code: 'CARIES', label: 'Sâu răng (Caries)', shortLabel: 'Sâu', color: '#ef4444', bgSoft: '#ef4444', textColor: '#ffffff' },
  { code: 'PULPITIS', label: 'Viêm tủy cấp / mạn', shortLabel: 'Tủy', color: '#8b5cf6', bgSoft: '#8b5cf6', textColor: '#ffffff' },
  { code: 'FILLED', label: 'Đã trám (Composite/GIC)', shortLabel: 'Trám', color: '#0d9488', bgSoft: '#0d9488', textColor: '#ffffff' },
  { code: 'CROWN', label: 'Bọc răng sứ / Mão', shortLabel: 'Sứ', color: '#0284c7', bgSoft: '#0284c7', textColor: '#ffffff' },
  { code: 'IMPLANT', label: 'Cấy ghép trụ Implant', shortLabel: 'Impl', color: '#f59e0b', bgSoft: '#f59e0b', textColor: '#ffffff' },
  { code: 'PERIODONTAL', label: 'Viêm nha chu / Lung lay', shortLabel: 'Nha chu', color: '#ea580c', bgSoft: '#ea580c', textColor: '#ffffff' },
  { code: 'EXTRACTION_INDICATED', label: 'Chỉ định nhổ răng', shortLabel: 'Nhổ', color: '#b91c1c', bgSoft: '#b91c1c', textColor: '#ffffff' },
  { code: 'MISSING', label: 'Mất răng', shortLabel: 'Mất', color: '#94a3b8', bgSoft: '#e2e8f0', textColor: '#475569' },
];

export const TOOTH_SURFACES: Array<{ code: 'O' | 'M' | 'D' | 'B' | 'L'; label: string }> = [
  { code: 'O', label: 'O - Mặt nhai / Cạnh cắn' },
  { code: 'M', label: 'M - Mặt gần' },
  { code: 'D', label: 'D - Mặt xa' },
  { code: 'B', label: 'B - Mặt ngoài (Má/Môi)' },
  { code: 'L', label: 'L - Mặt trong (Lưỡi/Khẩu cái)' },
];

export function getConditionMeta(code?: string) {
  return (
    TOOTH_CONDITIONS.find((c) => c.code === code) || TOOTH_CONDITIONS[0]
  );
}

export function formatCurrencyVND(amount?: number | string | null): string {
  const value = Number(amount || 0);
  return `${new Intl.NumberFormat('vi-VN').format(Number.isFinite(value) ? value : 0)} đ`;
}
