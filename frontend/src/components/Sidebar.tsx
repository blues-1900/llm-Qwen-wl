import React from 'react'
import { useChat } from '@/context/ChatContext'
import { useAuth } from '@/context/AuthContext'
import { formatDate, formatNumber } from '@/lib/utils'
import { Plus, MessageSquare, LogOut, X, PanelLeftClose, PanelLeft, FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import TokenRecordsModal from '@/components/TokenRecordsModal'

interface Props {
  onClose?: () => void
}

export default function Sidebar({ onClose }: Props) {
  const { sessions, currentSessionId, selectSession, newSession, loadSessions } = useChat()
  const { user, logout } = useAuth()
  const [collapsed, setCollapsed] = React.useState(false)
  const [showRecords, setShowRecords] = React.useState(false)

  React.useEffect(() => {
    loadSessions()
  }, [loadSessions])

  const isMobile = !!onClose

  const handleSelectSession = (sessionId: string) => {
    selectSession(sessionId)
    if (onClose) onClose()
  }

  const handleNewSession = () => {
    newSession()
    if (onClose) onClose()
  }

  const sidebarWidth = isMobile ? 'w-[280px] max-w-[85vw]' : collapsed ? 'w-[60px]' : 'w-[280px]'

  return (
    <aside className={`bg-sidebar text-sidebar-foreground flex flex-col h-full transition-all duration-300 ${sidebarWidth}`}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-sidebar-border gap-1">
        {!(collapsed && !isMobile) && (
          <h1 className="text-sm font-semibold tracking-wide text-sidebar-foreground/90 truncate">
            LLM 问答
          </h1>
        )}
        <div className="flex items-center gap-1 ml-auto">
          {/* Desktop: collapse toggle */}
          {!isMobile && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-hover"
              onClick={() => setCollapsed(prev => !prev)}
              title={collapsed ? '展开侧栏' : '收起侧栏'}
            >
              {collapsed ? <PanelLeft className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </Button>
          )}
          {/* New chat */}
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-hover"
            onClick={handleNewSession}
            title="新建对话"
          >
            <Plus className="w-5 h-5" />
          </Button>
          {/* Mobile: close button */}
          {isMobile && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-hover"
              onClick={onClose}
            >
              <X className="w-5 h-5" />
            </Button>
          )}
        </div>
      </div>

      {/* Conversation List */}
      <div className="flex-1 overflow-y-auto py-2 px-2">
        {!collapsed && sessions.length === 0 && (
          <p className="text-sidebar-foreground/40 text-xs text-center mt-8 px-2">
            暂无对话，点击 + 开始
          </p>
        )}
        {sessions.map((s) => (
          <button
            key={s.session_id}
            onClick={() => handleSelectSession(s.session_id)}
            className={`w-full text-left px-3 py-2.5 rounded-lg mb-0.5 transition-all duration-150 group ${
              s.session_id === currentSessionId
                ? 'bg-sidebar-active text-sidebar-foreground'
                : 'hover:bg-sidebar-hover text-sidebar-foreground/70'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <MessageSquare className="w-4 h-4 shrink-0 text-sidebar-foreground/40" />
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <p className="text-sm truncate">{s.title}</p>
                  <p className="text-[10px] text-sidebar-foreground/40 mt-0.5">
                    {formatDate(s.update_time)}
                  </p>
                </div>
              )}
            </div>
          </button>
        ))}

        {collapsed && !isMobile && sessions.map((s) => (
          <button
            key={s.session_id}
            onClick={() => selectSession(s.session_id)}
            className={`w-full flex justify-center py-2.5 rounded-lg mb-0.5 transition-all duration-150 ${
              s.session_id === currentSessionId
                ? 'bg-sidebar-active text-sidebar-foreground'
                : 'hover:bg-sidebar-hover text-sidebar-foreground/60'
            }`}
            title={s.title}
          >
            <MessageSquare className="w-4 h-4" />
          </button>
        ))}
      </div>

      {/* Footer */}
      <div className="border-t border-sidebar-border p-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
            <span className="text-xs font-semibold text-primary-foreground bg-primary rounded-full w-6 h-6 flex items-center justify-center">
              {user?.username?.charAt(0).toUpperCase()}
            </span>
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium truncate">{user?.username}</p>
              {user?.remaining_tokens != null && user.remaining_tokens !== -1 && (
                <div className="mt-1.5">
                  <div className="flex items-center justify-between text-[10px] text-sidebar-foreground/50 mb-0.5">
                    <span>剩余 Token</span>
                    <span className="tabular-nums">{formatNumber(user.remaining_tokens)}</span>
                  </div>
                  <div className="w-full h-1 bg-sidebar-hover rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min(100, Math.max(0, (user.remaining_tokens / (user.token_quota || 100000)) * 100))}%`,
                      }}
                    />
                  </div>
                  <button
                    onClick={() => setShowRecords(true)}
                    className="mt-1.5 w-full text-[10px] text-sidebar-foreground/40 hover:text-primary flex items-center justify-center gap-1 transition-colors"
                  >
                    <FileText className="w-3 h-3" />
                    消费记录
                  </button>
                </div>
              )}
            </div>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-sidebar-foreground/40 hover:text-red-400 hover:bg-sidebar-hover"
            onClick={logout}
            title="退出登录"
          >
            <LogOut className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <TokenRecordsModal open={showRecords} onClose={() => setShowRecords(false)} />
    </aside>
  )
}
