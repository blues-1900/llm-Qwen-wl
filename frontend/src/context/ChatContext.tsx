import React, { createContext, useContext, useState, useCallback } from 'react'
import { Session, Record as ChatRecord, UploadedFile } from '@/types'
import { authFetch } from '@/lib/api'

const ROLE_USER = 1
const ROLE_ASSISTANT = 2
interface ChatState {
  sessions: Session[]
  currentSessionId: string | null
  records: ChatRecord[]
  isSending: boolean
  error: string | null
  loadSessions: () => Promise<void>
  selectSession: (sessionId: string) => Promise<void>
  sendMessage: (text: string, files?: UploadedFile[]) => Promise<void>
  newSession: () => void
}

const ChatContext = createContext<ChatState | null>(null)

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const [sessions, setSessions] = useState<Session[]>([])
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null)
  const [records, setRecords] = useState<ChatRecord[]>([])
  const [isSending, setIsSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadSessions = useCallback(async () => {
    try {
      const res = await authFetch('/chat/sessions')
      setSessions(await res.json())
    } catch (err) {
      console.error('Failed to load sessions:', err)
    }
  }, [])

  const selectSession = useCallback(async (sessionId: string) => {
    try {
      const res = await authFetch(`/chat/sessions/${sessionId}`)
      const data = await res.json()
      setCurrentSessionId(sessionId)
      setRecords(data.records)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载会话失败')
    }
  }, [])

  const sendMessage = useCallback(async (text: string, uploadedFiles?: UploadedFile[]) => {
    setIsSending(true)
    setError(null)

    const fileIds = uploadedFiles?.map(f => f.id) || []

    // 乐观添加用户消息
    const tempUserId = Date.now()
    const tempUserMsg: ChatRecord = {
      id: tempUserId,
      session_id: currentSessionId || '',
      role: ROLE_USER,
      content: text,
      create_time: new Date().toISOString(),
    }
    const tempAssistantId = tempUserId + 1
    const tempAssistantMsg: ChatRecord = {
      id: tempAssistantId,
      session_id: currentSessionId || '',
      role: ROLE_ASSISTANT,
      content: '',
      create_time: new Date().toISOString(),
    }

    setRecords(prev => [...prev, tempUserMsg, tempAssistantMsg])

    try {
      const res = await authFetch('/chat/stream', {
        method: 'POST',
        body: JSON.stringify({
          message: text,
          session_id: currentSessionId || null,
          file_ids: fileIds.length > 0 ? fileIds : null,
        }),
      })

      if (!res.ok) throw new Error('请求失败')

      const reader = res.body?.getReader()
      if (!reader) throw new Error('无法读取响应流')

      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const jsonStr = line.slice(6)
          try {
            const event = JSON.parse(jsonStr)

            if (event.type === 'meta' && event.session_id) {
              // 新会话：更新 session_id
              if (!currentSessionId) {
                setCurrentSessionId(event.session_id)
                await loadSessions()
              }
              // 用真实的 user_record 替换临时消息
              if (event.user_record) {
                setRecords(prev => prev.map(r =>
                  r.id === tempUserId ? { ...event.user_record, id: event.user_record.id } : r
                ))
              }
            } else if (event.type === 'token') {
              // 逐字追加到助手消息
              setRecords(prev => prev.map(r =>
                r.id === tempAssistantId
                  ? { ...r, content: r.content + event.content }
                  : r
              ))
            } else if (event.type === 'done' && event.record) {
              // 用真实 record 替换临时消息
              setRecords(prev => prev.map(r =>
                r.id === tempAssistantId
                  ? { ...event.record, id: event.record.id }
                  : r
              ))
            } else if (event.type === 'error') {
              setError(event.message)
            }
          } catch {
            // 跳过无法解析的行
          }
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '发送失败'
      setError(msg)
      // 移除临时消息
      setRecords(prev => prev.filter(r => r.id !== tempUserId && r.id !== tempAssistantId))
    } finally {
      setIsSending(false)
    }
  }, [currentSessionId, loadSessions])

  const newSession = useCallback(() => {
    setCurrentSessionId(null)
    setRecords([])
    setError(null)
  }, [])

  return (
    <ChatContext.Provider value={{
      sessions, currentSessionId, records,
      isSending, error,
      loadSessions, selectSession, sendMessage, newSession,
    }}>
      {children}
    </ChatContext.Provider>
  )
}

export function useChat() {
  const ctx = useContext(ChatContext)
  if (!ctx) throw new Error('useChat must be used within ChatProvider')
  return ctx
}
