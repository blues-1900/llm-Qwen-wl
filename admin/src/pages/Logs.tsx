import React, { useEffect, useState, useCallback } from 'react'
import { useAdminAuth } from '@/context/AuthContext'
import { ApiLog, Paginated } from '@/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { formatDate, formatNumber } from '@/lib/utils'
import { adminApi } from '@/lib/api'
import { Search } from 'lucide-react'

export default function LogsPage() {
  const { token } = useAdminAuth()
  const [data, setData] = useState<Paginated<ApiLog> | null>(null)
  const [page, setPage] = useState(1)
  const [username, setUsername] = useState('')
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(false)

  const load = useCallback(async () => {
    if (!token) return
    setLoading(true)
    const params = new URLSearchParams({ page: String(page), page_size: '20' })
    if (username) params.set('username', username)
    if (status) params.set('status', status)
    try {
      setData(await adminApi<Paginated<ApiLog>>(`/api/admin/logs?${params}`))
    } catch { /* 401 handled by adminApi */ }
    setLoading(false)
  }, [token, page, username, status])

  useEffect(() => { load() }, [load])

  const totalPages = data ? Math.ceil(data.total / data.page_size) : 0

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto animate-fade-in">
      <h1 className="text-lg font-bold mb-4">API 日志</h1>

      <div className="flex flex-wrap gap-2 mb-4">
        <Input className="w-32 md:w-40" placeholder="用户名" value={username} onChange={e => { setUsername(e.target.value); setPage(1) }} />
        <select className="h-9 rounded-lg border border-border bg-card px-3 text-sm" value={status} onChange={e => { setStatus(e.target.value); setPage(1) }}>
          <option value="">全部状态</option>
          <option value="success">成功</option>
          <option value="error">失败</option>
        </select>
        <Button variant="outline" size="sm" onClick={() => load()}><Search className="w-3.5 h-3.5 mr-1" />搜索</Button>
      </div>

      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 border-b border-border">
              <tr>
                <th className="text-left px-3 py-3 font-medium text-muted-foreground">ID</th>
                <th className="text-left px-3 py-3 font-medium text-muted-foreground">用户</th>
                <th className="text-left px-3 py-3 font-medium text-muted-foreground hidden md:table-cell">模型</th>
                <th className="text-left px-3 py-3 font-medium text-muted-foreground">状态</th>
                <th className="text-right px-3 py-3 font-medium text-muted-foreground hidden lg:table-cell">Tokens (P/C)</th>
                <th className="text-right px-3 py-3 font-medium text-muted-foreground hidden md:table-cell">时间</th>
                <th className="text-right px-3 py-3 font-medium text-muted-foreground">耗时</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data?.items.map(log => {
                const duration = log.request_time && log.response_time
                  ? Math.round((new Date(log.response_time).getTime() - new Date(log.request_time).getTime()) / 1000)
                  : null
                return (
                  <tr key={log.id} className="hover:bg-muted/20">
                    <td className="px-3 py-3 text-muted-foreground text-xs">{log.id}</td>
                    <td className="px-3 py-3 text-xs">{log.username}</td>
                    <td className="px-3 py-3 text-xs text-muted-foreground hidden md:table-cell">{log.model}</td>
                    <td className="px-3 py-3">
                      <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${log.status === 'success' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                        {log.status === 'success' ? '成功' : '失败'}
                      </span>
                      {log.error_message && <span className="text-[10px] text-destructive block mt-0.5 truncate max-w-[120px]">{log.error_message}</span>}
                    </td>
                    <td className="px-3 py-3 text-xs text-right text-muted-foreground hidden lg:table-cell">{formatNumber(log.prompt_tokens)} / {formatNumber(log.completion_tokens)}</td>
                    <td className="px-3 py-3 text-xs text-right text-muted-foreground hidden md:table-cell">{formatDate(log.request_time)}</td>
                    <td className="px-3 py-3 text-xs text-right text-muted-foreground">{duration !== null ? `${duration}s` : '-'}</td>
                  </tr>
                )
              })}
              {(!data || data.items.length === 0) && (
                <tr><td colSpan={7} className="text-center py-10 text-muted-foreground">{loading ? '加载中...' : '暂无数据'}</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border">
            <span className="text-xs text-muted-foreground">共 {data?.total} 条</span>
            <div className="flex gap-1">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>上一页</Button>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>下一页</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
