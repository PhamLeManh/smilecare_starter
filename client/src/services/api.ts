const API_BASE_URL = '/api';

export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data?: T;
  errors?: any;
}

export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = localStorage.getItem('smilecare_token');

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const data: ApiResponse<T> = await response.json().catch(() => ({
    success: false,
    message: 'Lỗi giải mã phản hồi máy chủ',
  }));

  if (!response.ok || !data.success) {
    if (response.status === 401) {
      const currentToken = localStorage.getItem('smilecare_token');
      // Chỉ xóa token nếu không phải mock dev token
      if (currentToken && !currentToken.startsWith('mock_token_for_')) {
        localStorage.removeItem('smilecare_token');
        localStorage.removeItem('smilecare_user');
      }
    }
    throw new Error(data.message || `Lỗi API (${response.status})`);
  }

  return data.data as T;
}
