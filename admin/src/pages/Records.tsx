import React, { useEffect, useState, useCallback } from 'react'
import { useAdminAuth } from '@/context/AuthContext'
import { ChatRecord, Paginated } from '@/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { formatDate } from '@/lib/utils'
import { adminApi } from '@/lib/api'
import { Search } from 'lucide-react'

export default function RecordsPage() {
  const { token } = useAdminAuth()
  const [data, setData] = useState<Paginated<ChatRecord> | null>(null)
  const [page, setPage] = useState(1)
  const [username, setUsername] = useState('')
  const [sid, setSid] = useState('')
  const [role, setRole] = useState('')
  const [loading, setLoading] = useState(false)

  const load = useCallback(async () => {
    if (!token) return
    setLoading(true)
    const params = new URLSearchParams({ page: String(page), page_size: '20' })
    if (username) params.set('username', username)
    if (sid) params.set('session_id', sid)
    if (role) params.set('role', role)
    try {
      setData(await adminApi<Paginated<ChatRecord>>(`/api/admin/records?${params}`))
    } catch { /* 401 handled by adminApi */ }
    setLoading(false)
  }, [token, page, username, sid, role])

  useEffect(() => { load() }, [load])

  const totalPages = data ? Math.ceil(data.total / data.page_size) : 0

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto animate-fade-in">
      <h1 className="text-lg font-bold mb-4">问答记录</h1>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 mb-4">
        <Input className="w-32 md:w-40" placeholder="用户名" value={username} onChange={e => { setUsername(e.target.value); setPage(1) }} />
        <Input className="w-40 md:w-56" placeholder="Session ID" value={sid} onChange={e => { setSid(e.target.value); setPage(1) }} />
        <select className="h-9 rounded-lg border border-border bg-card px-3 text-sm" value={role} onChange={e => { setRole(e.target.value); setPage(1) }}>
          <option value="">全部角色</option>
          <option value="1">用户提问</option>
          <option value="2">模型回答</option>
        </select>
        <Button variant="outline" size="sm" onClick={() => load()}><Search className="w-3.5 h-3.5 mr-1" />搜索</Button>
      </div>

      {/* Table */}
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 border-b border-border">
              <tr>
                <th className="text-left px-3 py-3 font-medium text-muted-foreground">ID</th>
                <th className="text-left px-3 py-3 font-medium text-muted-foreground">用户</th>
                <th className="text-left px-3 py-3 font-medium text-muted-foreground">角色</th>
                <th className="text-left px-3 py-3 font-medium text-muted-foreground hidden md:table-cell">模型</th>
                <th className="text-left px-3 py-3 font-medium text-muted-foreground">内容</th>
                <th className="text-right px-3 py-3 font-medium text-muted-foreground hidden lg:table-cell">Tokens</th>
                <th className="text-right px-3 py-3 font-medium text-muted-foreground hidden md:table-cell">时间</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data?.items.map(r => (
                <tr key={r.id} className="hover:bg-muted/20">
                  <td className="px-3 py-3 text-muted-foreground text-xs">{r.id}</td>
                  <td className="px-3 py-3 text-xs">{r.username}</td>
                  <td className="px-3 py-3 text-xs text-muted-foreground hidden md:table-cell">{r.model_name || '-'}</td>
                  <td className="px-3 py-3"><span className={`text-xs px-1.5 py-0.5 rounded font-medium ${r.role === 1 ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'}`}>{r.role === 1 ? '提问' : '回答'}</span></td>
                  <td className="px-3 py-3 text-xs max-w-[200px] md:max-w-[300px] truncate">{r.content}</td>
                  <td className="px-3 py-3 text-xs text-right text-muted-foreground hidden lg:table-cell">{r.prompt_tokens} / {r.completion_tokens}</td>
                  <td className="px-3 py-3 text-xs text-right text-muted-foreground hidden md:table-cell">{formatDate(r.create_time)}</td>
                </tr>
              ))}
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
