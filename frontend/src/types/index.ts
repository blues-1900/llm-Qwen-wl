export interface User {
  id: number
  username: string
  role?: string
  token_quota?: number
  remaining_tokens?: number
  created_at: string
}

export interface Session {
  id: number
  session_id: string
  title: string
  create_time: string
  update_time: string
  status: number
}

export interface Record {
  id: number
  session_id: string
  role: number          // 1=用户提问, 2=模型回答
  content: string
  model_name?: string
  prompt_tokens?: number
  completion_tokens?: number
  create_time: string
}

export interface SessionDetail extends Session {
  records: Record[]
}

export interface ChatResponse {
  session_id: string
  assistant: Record
  user_message: Record
}

export interface UploadedFile {
  id: number
  original_name: string
  oss_url: string
  file_size: number
  file_type: string
  create_time: string
}

export interface TokenResponse {
  access_token: string
  token_type: string
  user: User
}

export interface TokenLog {
  id: number
  session_id: string
  model: string
  prompt_tokens: number
  completion_tokens: number
  status: string
  request_time: string
}

export interface TokenLogPage {
  total: number
  page: number
  page_size: number
  total_pages: number
  items: TokenLog[]
}

export interface ApiError {
  detail: string
}
