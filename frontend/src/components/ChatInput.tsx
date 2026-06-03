import React, { useRef, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { ArrowUp, Loader2, Paperclip, X, FileText } from 'lucide-react'
import { UploadedFile } from '@/types'

const MAX_FILES = 1

interface Props {
  onSend: (text: string, files: UploadedFile[]) => void
  isSending: boolean
  disabled: boolean
}

export default function ChatInput({ onSend, isSending, disabled }: Props) {
  const [text, setText] = useState('')
  const [files, setFiles] = useState<UploadedFile[]>([])
  const [uploading, setUploading] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 160) + 'px'
    }
  }, [text])

  const uploadFile = async (file: File): Promise<UploadedFile | null> => {
    const formData = new FormData()
    formData.append('file', file)
    try {
      const token = localStorage.getItem('token')
      const res = await fetch('/api/chat/upload', {
        method: 'POST',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
        body: formData,
      })
      if (res.status === 401) {
        localStorage.removeItem('token')
        localStorage.removeItem('user')
        window.location.href = '/'
        return null
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: '上传失败' }))
        alert(err.detail || '上传失败')
        return null
      }
      return await res.json()
    } catch {
      alert('上传失败，请重试')
      return null
    }
  }

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = e.target.files
    if (!selectedFiles?.length) return

    if (files.length + selectedFiles.length > MAX_FILES) {
      alert(`最多上传 ${MAX_FILES} 个文件`)
      return
    }

    setUploading(true)
    for (let i = 0; i < selectedFiles.length; i++) {
      const uploaded = await uploadFile(selectedFiles[i])
      if (uploaded) {
        setFiles(prev => [...prev, uploaded])
      }
    }
    setUploading(false)

    // 清空 input 以便重新选择相同文件
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const removeFile = (id: number) => {
    setFiles(prev => prev.filter(f => f.id !== id))
  }

  const handleSend = () => {
    const trimmed = text.trim()
    if ((!trimmed && files.length === 0) || isSending || disabled || uploading) return
    onSend(trimmed || '[文件]', files)
    setText('')
    setFiles([])
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="border-t border-border bg-background px-3 md:px-4 py-2.5 md:py-3">
      <div className="max-w-[48rem] mx-auto">
        {/* 文件预览列表 */}
        {files.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-2">
            {files.map(f => (
              <div key={f.id} className="flex items-center gap-1.5 bg-muted/50 border border-border rounded-lg px-2.5 py-1 text-xs max-w-[180px]">
                <FileText className="w-3 h-3 text-muted-foreground shrink-0" />
                <span className="truncate">{f.original_name}</span>
                <button
                  onClick={() => removeFile(f.id)}
                  className="shrink-0 text-muted-foreground hover:text-foreground ml-0.5"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="relative flex items-end gap-2 bg-card border border-border rounded-2xl px-3 md:px-4 py-1.5 md:py-2 shadow-sm focus-within:ring-2 focus-within:ring-ring/20 focus-within:border-ring/50 transition-all duration-200">
          {/* 上传按钮 */}
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={handleFileSelect}
            accept=".jpg,.jpeg,.png,.gif,.bmp,.webp,.svg,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.md,.json,.xml,.yaml,.yml,.py,.js,.ts,.java,.c,.cpp,.h,.go,.rs,.html,.css,.sql,.sh,.zip,.rar,.7z,.tar,.gz,.mp4,.avi,.mov,.mkv,.wmv,.flv,.webm,.3gp"
          />
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="h-8 w-8 rounded-lg shrink-0 text-muted-foreground hover:text-foreground"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled || uploading || files.length >= MAX_FILES}
            title="上传文件"
          >
            {uploading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Paperclip className="w-4 h-4" />
            )}
          </Button>

          <Textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="输入您的问题..."
            disabled={disabled}
            rows={1}
            className="border-0 bg-transparent shadow-none focus-visible:ring-0 focus-visible:ring-offset-0 min-h-[36px] py-1.5 md:py-2 px-0 text-sm placeholder:text-muted-foreground/50 resize-none"
          />
          <Button
            size="icon"
            className="h-8 w-8 md:h-9 md:w-9 rounded-xl shrink-0 premium"
            onClick={handleSend}
            disabled={isSending || (!text.trim() && files.length === 0) || disabled || uploading}
          >
            {isSending ? (
              <Loader2 className="w-3.5 h-3.5 md:w-4 md:h-4 animate-spin" />
            ) : (
              <ArrowUp className="w-3.5 h-3.5 md:w-4 md:h-4" />
            )}
          </Button>
        </div>
        <p className="text-[10px] text-muted-foreground/50 text-center mt-1.5 md:mt-2">
          动作分析问答系统 · 内容由 AI 生成，仅供参考 · 单次支持上传 {MAX_FILES} 个文件
        </p>
      </div>
    </div>
  )
}
