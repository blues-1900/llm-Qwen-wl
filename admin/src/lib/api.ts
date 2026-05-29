const TOKEN_KEY = 'admin_token'
const LOGIN_PATH = '/admin/login'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY)
}

/**
 * 统一的 admin API 请求工具
 * - 自动添加 Authorization header
 * - 收到 401 时自动清除 token 并跳转登录页
 */
export async function adminApi<T = unknown>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken()

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }

  const res = await fetch(url, { ...options, headers })

  if (res.status === 401) {
    clearToken()
    // 不在登录页才跳转，避免死循环
    if (!window.location.pathname.startsWith(LOGIN_PATH)) {
      window.location.href = LOGIN_PATH
    }
    throw new Error('认证已过期，请重新登录')
  }

  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error((data as { detail?: string }).detail || `请求失败 (${res.status})`)
  }

  // 204 No Content
  if (res.status === 204) return undefined as T

  return res.json()
}
