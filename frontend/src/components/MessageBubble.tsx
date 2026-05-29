import React from 'react'
import { Record } from '@/types'
import { Sparkles, User } from 'lucide-react'
import { cn } from '@/lib/utils'

interface Props {
  message: Record
}

export default function MessageBubble({ message }: Props) {
  const isUser = message.role === 1

  return (
    <div
      className={cn(
        'flex gap-3 md:gap-4 px-3 md:px-4 py-4 md:py-6 animate-fade-in',
        isUser ? 'flex-row-reverse justify-start' : 'bg-muted/30'
      )}
    >
      <div className="shrink-0">
        {isUser ? (
          <div className="w-7 h-7 md:w-8 md:h-8 rounded-full bg-primary/10 flex items-center justify-center ring-1 ring-primary/20">
            <User className="w-3.5 h-3.5 md:w-4 md:h-4 text-primary" />
          </div>
        ) : (
          <div className="w-7 h-7 md:w-8 md:h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-sm">
            <Sparkles className="w-3.5 h-3.5 md:w-4 md:h-4 text-white" />
          </div>
        )}
      </div>

      <div className={cn(
        'min-w-0 max-w-[48rem]',
        isUser ? 'flex-1' : 'flex-1'
      )}>
        <div className={cn(
          'flex items-center gap-2 mb-1',
          isUser && 'justify-end'
        )}>
          <span className="text-xs font-semibold text-muted-foreground">
            {isUser ? '你' : 'AI 助手'}
          </span>
          <span className="text-[10px] text-muted-foreground/50">
            {new Date(message.create_time).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
        <div className={cn(
          'text-sm leading-relaxed whitespace-pre-wrap break-words',
          isUser ? 'text-right text-foreground' : 'text-foreground'
        )}>
          {message.content}
        </div>
      </div>
    </div>
  )
}
