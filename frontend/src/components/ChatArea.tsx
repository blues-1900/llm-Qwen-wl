import React, { useRef, useEffect } from 'react'
import { useChat } from '@/context/ChatContext'
import MessageBubble from './MessageBubble'
import WelcomeScreen from './WelcomeScreen'
import ChatInput from './ChatInput'
import { Loader2, Menu } from 'lucide-react'

interface Props {
  onMenuClick: () => void
}

export default function ChatArea({ onMenuClick }: Props) {
  const { records, currentSessionId, isSending, sendMessage, error } = useChat()
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [records, isSending])

  const handleSuggestion = (text: string) => {
    sendMessage(text)
  }

  return (
    <div className="flex-1 flex flex-col h-full min-w-0 bg-background">
      {/* Header */}
      <div className="px-3 md:px-4 py-3 border-b border-border bg-background/80 backdrop-blur-sm flex items-center gap-2 md:gap-3">
        {/* Mobile menu button */}
        <button
          className="md:hidden p-1 -ml-1 text-muted-foreground hover:text-foreground transition-colors shrink-0"
          onClick={onMenuClick}
          aria-label="打开菜单"
        >
          <Menu className="w-5 h-5" />
        </button>

        {currentSessionId ? (
          <h2 className="text-sm font-medium text-foreground truncate">
            {records.length > 0
              ? records.find(m => m.role === 1)?.content?.slice(0, 40) || '会话'
              : '会话'}
          </h2>
        ) : (
          <h2 className="text-sm font-medium text-muted-foreground">新会话</h2>
        )}
      </div>

      {/* Messages / Welcome */}
      <div className="flex-1 overflow-y-auto">
        {records.length === 0 && !currentSessionId ? (
          <WelcomeScreen onSuggestion={handleSuggestion} />
        ) : (
          <div className="divide-y divide-border/50">
            {records.map((msg) => (
              <MessageBubble key={msg.id} message={msg} />
            ))}

            {/* Typing indicator - only shown before first assistant token arrives */}
            {isSending && records.length > 0 && records[records.length - 1]?.role === 1 && (
              <div className="flex gap-3 md:gap-4 px-3 md:px-4 py-4 md:py-6 animate-fade-in">
                <div className="w-7 h-7 md:w-8 md:h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-sm shadow-indigo-500/20 overflow-hidden">
                  <img src="/logo.png" alt="AI" className="w-full h-full object-cover" />
                </div>
                <div className="px-4 py-3 rounded-2xl rounded-tl-md bg-assistant-bubble border border-border/30 shadow-sm">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-medium text-muted-foreground mr-1">思考中</span>
                    <div className="typing-dot w-1.5 h-1.5 rounded-full bg-muted-foreground/40" />
                    <div className="typing-dot w-1.5 h-1.5 rounded-full bg-muted-foreground/40" />
                    <div className="typing-dot w-1.5 h-1.5 rounded-full bg-muted-foreground/40" />
                  </div>
                </div>
              </div>
            )}

            {/* Error */}
            {error && (
              <div className="px-3 md:px-4 py-3 text-center">
                <span className="text-xs text-destructive bg-destructive/10 rounded-lg px-3 py-1.5">
                  {error}
                </span>
              </div>
            )}

            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Input */}
      <ChatInput
        onSend={sendMessage}
        isSending={isSending}
        disabled={false}
      />
    </div>
  )
}
