export interface User {
  id: number
  username: string
  role: string
  token_quota: number
  created_at: string
}

export interface ModelConfig {
  id: number
  model_name: string
  api_key: string
  is_default: number
  status: number
  create_time: string
  update_time: string
}

export interface ChatRecord {
  id: number
  username: string
  session_id: string
  role: number
  content: string
  model_name: string
  prompt_tokens: number
  completion_tokens: number
  create_time: string
}

export interface ApiLog {
  id: number
  username: string
  session_id: string
  model: string
  prompt_tokens: number
  completion_tokens: number
  status: string
  error_message?: string
  request_time: string
  response_time?: string
}

export interface Stats {
  total_users: number
  total_sessions: number
  total_records: number
  total_prompt_tokens: number
  total_completion_tokens: number
  total_api_calls: number
  success_calls: number
  error_calls: number
}

export interface TokenByUser {
  username: string
  calls: number
  prompt_tokens: number
  completion_tokens: number
}

export interface TokenSummary {
  by_user: TokenByUser[]
  total: {
    prompt_tokens: number
    completion_tokens: number
    total_calls: number
  }
}

export interface Paginated<T> {
  total: number
  page: number
  page_size: number
  items: T[]
}

export interface TokenResponse {
  access_token: string
  token_type: string
  user: User
}
