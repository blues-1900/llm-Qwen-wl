import React, { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Record } from '@/types'
import { User, Copy, Check, ChevronDown, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

interface Props {
  message: Record
}

function CodeBlock({ language, children }: { language?: string; children: string }) {
  const [copied, setCopied] = useState(false)
  const [folded, setFolded] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(children)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Fallback for older browsers
      const textarea = document.createElement('textarea')
      textarea.value = children
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const lineCount = children.split('\n').length

  return (
    <div className="my-3 rounded-lg border border-border overflow-hidden bg-[#1e1e2e] dark:bg-[#1a1a2e]">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#2a2a3e] dark:bg-[#252535] border-b border-border/20">
        <div className="flex items-center gap-2">
          {lineCount > 15 && (
            <button
              onClick={() => setFolded(!folded)}
              className="p-0.5 text-gray-400 hover:text-gray-200 transition-colors"
              aria-label={folded ? '展开代码块' : '折叠代码块'}
            >
              {folded ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          )}
          {language && (
            <span className="text-xs font-medium text-gray-400 uppercase">{language}</span>
          )}
        </div>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-200 transition-colors px-1.5 py-0.5 rounded hover:bg-white/5"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-green-400" />
              <span className="text-green-400">已复制</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>复制</span>
            </>
          )}
        </button>
      </div>
      {/* Code */}
      {!folded && (
        <pre className="overflow-x-auto p-3 text-sm leading-relaxed">
          <code className="text-gray-200 font-mono text-[13px]">
            {children.replace(/\n$/, '')}
          </code>
        </pre>
      )}
    </div>
  )
}

function InlineCode({ children }: { children: React.ReactNode }) {
  return (
    <code className="px-1.5 py-0.5 rounded-md bg-[#1e1e2e]/10 dark:bg-white/10 text-[13px] font-mono text-pink-600 dark:text-pink-400 border border-border/50">
      {children}
    </code>
  )
}

export default function MessageBubble({ message }: Props) {
  const isUser = message.role === 1

  return (
    <div
      className={cn(
        'flex gap-3 md:gap-4 px-3 md:px-4 py-4 md:py-6 animate-fade-in group',
        isUser ? 'flex-row-reverse' : ''
      )}
    >
      {/* Avatar */}
      <div className="shrink-0">
        {isUser ? (
          <div className="w-7 h-7 md:w-8 md:h-8 rounded-full bg-primary/10 flex items-center justify-center ring-1 ring-primary/20">
            <User className="w-3.5 h-3.5 md:w-4 md:h-4 text-primary" />
          </div>
        ) : (
          <div className="w-7 h-7 md:w-8 md:h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-sm shadow-indigo-500/20 overflow-hidden">
            <img src="/logo.png" alt="AI" className="w-full h-full object-cover" />
          </div>
        )}
      </div>

      {/* Content */}
      <div className="min-w-0 max-w-[48rem] flex-1">
        {/* Header */}
        <div className={cn(
          'flex items-center gap-2 mb-2',
          isUser && 'justify-end'
        )}>
          <span className="text-xs font-semibold text-muted-foreground">
            {isUser ? '你' : 'AI 助手'}
          </span>
          <span className="text-[10px] text-muted-foreground/40">
            {new Date(message.create_time).toLocaleTimeString('zh-CN', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        </div>

        {/* Body */}
        {isUser ? (
          <div className={cn(
            'inline-block max-w-full px-4 py-2.5 rounded-2xl',
            'bg-primary text-primary-foreground',
            'rounded-tr-md'
          )}>
            <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
              {message.content}
            </p>
          </div>
        ) : (
          <div className={cn(
            'px-4 py-3 rounded-2xl',
            'bg-assistant-bubble text-assistant-text',
            'rounded-tl-md border border-border/30',
            'shadow-sm'
          )}>
            <div className="prose prose-sm max-w-none dark:prose-invert
              prose-headings:font-semibold prose-headings:text-foreground
              prose-h1:text-lg prose-h1:mt-4 prose-h1:mb-2
              prose-h2:text-base prose-h2:mt-3 prose-h2:mb-2
              prose-h3:text-[15px] prose-h3:mt-3 prose-h3:mb-1
              prose-p:my-1.5 prose-p:leading-relaxed
              prose-a:text-primary prose-a:no-underline hover:prose-a:underline
              prose-strong:text-foreground prose-strong:font-semibold
              prose-ul:my-1.5 prose-ul:list-disc prose-ul:pl-5
              prose-ol:my-1.5 prose-ol:list-decimal prose-ol:pl-5
              prose-li:my-0.5 prose-li:leading-relaxed
              prose-blockquote:border-l-primary prose-blockquote:bg-primary/5
              prose-blockquote:py-0.5 prose-blockquote:px-3 prose-blockquote:my-2
              prose-blockquote:rounded-r-lg
              prose-hr:my-3 prose-hr:border-border
              prose-table:my-2 prose-table:border-collapse prose-table:w-full
              prose-th:bg-muted prose-th:px-3 prose-th:py-1.5 prose-th:text-xs prose-th:font-medium prose-th:text-left
              prose-td:px-3 prose-td:py-1.5 prose-td:text-sm prose-td:border-b prose-td:border-border/50
              prose-img:rounded-lg prose-img:my-2
            ">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  code({ className, children, ...props }) {
                    const match = /language-(\w+)/.exec(className || '')
                    const isInline = !match && !className
                    if (isInline) {
                      return <InlineCode>{children}</InlineCode>
                    }
                    return (
                      <CodeBlock language={match ? match[1] : undefined}>
                        {String(children).replace(/\n$/, '')}
                      </CodeBlock>
                    )
                  },
                  pre({ children }) {
                    return <>{children}</>
                  },
                }}
              >
                {message.content}
              </ReactMarkdown>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
