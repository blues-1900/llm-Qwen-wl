import React, { useEffect, useState, useCallback } from 'react'
import { X, Zap, AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, ArrowUp, ArrowDown } from 'lucide-react'
import { api } from '@/lib/api'
import { formatNumber } from '@/lib/utils'
import type { TokenLog } from '@/types'

interface Props {
  open: boolean
  onClose: () => void
}

function PageBar({ page, totalPages, loading, onPage }: {
  page: number
  totalPages: number
  loading: boolean
  onPage: (p: number) => void
}) {
  if (totalPages <= 1) return null

  const pageNumbers: number[] = []
  const start = Math.max(1, page - 2)
  const end = Math.min(totalPages, page + 2)
  for (let i = start; i <= end; i++) pageNumbers.push(i)

  return (
    <div className="px-4 sm:px-6 py-3 border-t flex items-center justify-center gap-0.5 sm:gap-1">
      <button
        onClick={() => onPage(page - 1)}
        disabled={page <= 1 || loading}
        className="p-1.5 rounded hover:bg-muted transition-colors disabled:opacity-30"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
      {start > 1 && (
        <>
          <button onClick={() => onPage(1)} className="w-7 h-7 sm:w-8 sm:h-8 rounded text-sm hover:bg-muted transition-colors">1</button>
          {start > 2 && <span className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center text-muted-foreground text-xs">...</span>}
        </>
      )}
      {pageNumbers.map(p => (
        <button
          key={p}
          onClick={() => onPage(p)}
          className={`w-7 h-7 sm:w-8 sm:h-8 rounded text-sm transition-colors ${
            p === page
              ? 'bg-primary text-primary-foreground'
              : 'hover:bg-muted'
          }`}
        >
          {p}
        </button>
      ))}
      {end < totalPages && (
        <>
          {end < totalPages - 1 && <span className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center text-muted-foreground text-xs">...</span>}
          <button onClick={() => onPage(totalPages)} className="w-7 h-7 sm:w-8 sm:h-8 rounded text-sm hover:bg-muted transition-colors">{totalPages}</button>
        </>
      )}
      <button
        onClick={() => onPage(page + 1)}
        disabled={page >= totalPages || loading}
        className="p-1.5 rounded hover:bg-muted transition-colors disabled:opacity-30"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  )
}

export default function TokenRecordsModal({ open, onClose }: Props) {
  const [logs, setLogs] = useState<TokenLog[]>([])
  const [loading, setLoading] = useState(false)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)

  const loadLogs = useCallback(async (p: number) => {
    setLoading(true)
    try {
      const data = await api.getTokenLogs(p, 20)
      setLogs(data.items)
      setTotal(data.total)
      setTotalPages(data.total_pages)
    } catch (e) {
      console.error('加载 token 记录失败', e)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (open) {
      setPage(1)
      loadLogs(1)
    }
  }, [open, loadLogs])

  const goPage = (p: number) => {
    if (p < 1 || p > totalPages || p === page) return
    setPage(p)
    loadLogs(p)
  }

  if (!open) return null

  const pageUsed = logs.reduce((sum, l) => sum + l.prompt_tokens + l.completion_tokens, 0)

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40">
      <div className="bg-background rounded-t-lg sm:rounded-lg shadow-xl w-full sm:max-w-2xl max-h-[92vh] sm:max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 border-b shrink-0">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
            <h2 className="text-sm sm:text-base font-semibold">Token 消耗记录</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-muted transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary */}
        <div className="px-4 sm:px-6 py-2.5 sm:py-3 bg-muted/30 text-xs sm:text-sm text-muted-foreground flex items-center justify-between shrink-0">
          <span>
            共 <span className="font-semibold text-foreground">{formatNumber(total)}</span> 条
            <span className="hidden sm:inline">，本页消耗 <span className="font-semibold text-foreground">{formatNumber(pageUsed)}</span> Token</span>
          </span>
          <span className="text-xs">
            第 {page}/{totalPages} 页
          </span>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto">
          {logs.length === 0 && !loading ? (
            <div className="flex flex-col items-center justify-center py-16 sm:py-12 text-muted-foreground">
              <Zap className="w-8 h-8 mb-2 opacity-30" />
              <p className="text-sm">暂无消耗记录</p>
            </div>
          ) : (
            <>
              {/* Desktop: table */}
              <table className="hidden sm:table w-full text-sm">
                <thead className="sticky top-0 bg-muted/50 text-muted-foreground">
                  <tr>
                    <th className="text-left px-6 py-2.5 font-medium">时间</th>
                    <th className="text-left px-6 py-2.5 font-medium">模型</th>
                    <th className="text-right px-6 py-2.5 font-medium">输入</th>
                    <th className="text-right px-6 py-2.5 font-medium">输出</th>
                    <th className="text-right px-6 py-2.5 font-medium">小计</th>
                    <th className="text-center px-6 py-2.5 font-medium">状态</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {logs.map(log => (
                    <tr key={log.id} className="hover:bg-muted/20 transition-colors">
                      <td className="px-6 py-2.5 text-muted-foreground whitespace-nowrap">
                        {new Date(log.request_time).toLocaleString('zh-CN', {
                          month: '2-digit',
                          day: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="px-6 py-2.5 text-xs font-mono">{log.model}</td>
                      <td className="px-6 py-2.5 text-right tabular-nums">{formatNumber(log.prompt_tokens)}</td>
                      <td className="px-6 py-2.5 text-right tabular-nums">{formatNumber(log.completion_tokens)}</td>
                      <td className="px-6 py-2.5 text-right tabular-nums font-medium">
                        {formatNumber(log.prompt_tokens + log.completion_tokens)}
                      </td>
                      <td className="px-6 py-2.5 text-center">
                        {log.status === 'success' ? (
                          <CheckCircle2 className="w-4 h-4 text-green-500 inline" />
                        ) : (
                          <AlertCircle className="w-4 h-4 text-red-400 inline" />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Mobile: card list */}
              <div className="sm:hidden divide-y">
                {logs.map(log => {
                  const totalTokens = log.prompt_tokens + log.completion_tokens
                  return (
                    <div key={log.id} className="px-4 py-3">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs text-muted-foreground">
                          {new Date(log.request_time).toLocaleString('zh-CN', {
                            month: '2-digit',
                            day: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        {log.status === 'success' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />
                        ) : (
                          <AlertCircle className="w-3.5 h-3.5 text-red-400" />
                        )}
                      </div>

                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-mono text-muted-foreground">{log.model}</span>
                        <span className="text-sm font-semibold tabular-nums">{formatNumber(totalTokens)}</span>
                      </div>

                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span className="flex items-center gap-0.5">
                          <ArrowUp className="w-3 h-3" />
                          {formatNumber(log.prompt_tokens)}
                        </span>
                        <span className="flex items-center gap-0.5">
                          <ArrowDown className="w-3 h-3" />
                          {formatNumber(log.completion_tokens)}
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </div>

        {/* Pagination */}
        <PageBar page={page} totalPages={totalPages} loading={loading} onPage={goPage} />

        {/* Safe area for mobile */}
        <div className="h-[env(safe-area-inset-bottom,0px)] shrink-0 sm:hidden" />
      </div>
    </div>
  )
}
