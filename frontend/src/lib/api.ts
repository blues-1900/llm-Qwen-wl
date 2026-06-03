import { TokenResponse, ChatResponse, Session, SessionDetail, TokenLogPage } from '@/types'

const BASE = '/api'

function clearAuthAndRedirect() {
  localStorage.removeItem('token')
  localStorage.removeItem('user')
  window.location.href = '/'
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const token = localStorage.getItem('token')
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options?.headers as Record<string, string> || {}),
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }
  const res = await fetch(`${BASE}${url}`, { ...options, headers })

  if (res.status === 401) {
    clearAuthAndRedirect()
    throw new Error('认证已过期，请重新登录')
  }

  const data = await res.json()
  if (!res.ok) {
    throw new Error(data.detail || '请求失败')
  }
  return data as T
}

/**
 * 与 request 类似，但返回原始 Response（用于流式请求等场景）
 * 401 时同样自动清除认证并跳转
 */
export async function authFetch(url: string, options?: RequestInit): Promise<Response> {
  const token = localStorage.getItem('token')
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options?.headers as Record<string, string> || {}),
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }
  const res = await fetch(`${BASE}${url}`, { ...options, headers })

  if (res.status === 401) {
    clearAuthAndRedirect()
    throw new Error('认证已过期，请重新登录')
  }

  if (!res.ok) {
    const data = await res.json().catch(() => ({ detail: '请求失败' }))
    throw new Error(data.detail || '请求失败')
  }
  return res
}

export const api = {
  // Auth
  register: (username: string, password: string) =>
    request<TokenResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  login: (username: string, password: string) =>
    request<TokenResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  // Chat
  sendMessage: (message: string, sessionId?: string) =>
    request<ChatResponse>('/chat/send', {
      method: 'POST',
      body: JSON.stringify({ message, session_id: sessionId || null }),
    }),

  getSessions: () =>
    request<Session[]>('/chat/sessions'),

  getSession: (sessionId: string) =>
    request<SessionDetail>(`/chat/sessions/${sessionId}`),

  // Token logs
  getTokenLogs: (page: number = 1, pageSize: number = 20) =>
    request<TokenLogPage>(`/chat/token-logs?page=${page}&page_size=${pageSize}`),
}
