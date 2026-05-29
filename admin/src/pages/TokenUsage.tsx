import React, { useEffect, useState } from 'react'
import { useAdminAuth } from '@/context/AuthContext'
import { TokenSummary } from '@/types'
import { formatNumber } from '@/lib/utils'
import { adminApi } from '@/lib/api'

export default function TokenUsagePage() {
  const { token } = useAdminAuth()
  const [data, setData] = useState<TokenSummary | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!token) return
    adminApi<TokenSummary>('/api/admin/token-summary')
      .then(setData)
      .finally(() => setLoading(false))
  }, [token])

  if (loading) return <div className="flex items-center justify-center h-full text-muted-foreground text-sm">加载中...</div>

  const total = data?.total

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto animate-fade-in">
      <h1 className="text-lg font-bold mb-6">Token 消耗记录</h1>

      {/* Total summary */}
      <div className="grid grid-cols-3 gap-3 md:gap-4 mb-6">
        <div className="bg-card border border-border rounded-xl p-4">
          <p className="text-xs text-muted-foreground">总调用次数</p>
          <p className="text-2xl font-bold mt-1">{formatNumber(total?.total_calls || 0)}</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <p className="text-xs text-muted-foreground">Prompt Tokens</p>
          <p className="text-2xl font-bold mt-1 text-indigo-600">{formatNumber(total?.prompt_tokens || 0)}</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <p className="text-xs text-muted-foreground">Completion Tokens</p>
          <p className="text-2xl font-bold mt-1 text-teal-600">{formatNumber(total?.completion_tokens || 0)}</p>
        </div>
      </div>

      {/* Per-user breakdown */}
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-border bg-muted/30">
          <h2 className="text-sm font-medium">按用户统计</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 border-b border-border">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">用户</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">调用次数</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">Prompt Tokens</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">Completion Tokens</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">总计</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data?.by_user.map(u => (
                <tr key={u.username} className="hover:bg-muted/20">
                  <td className="px-4 py-3 font-medium">{u.username}</td>
                  <td className="px-4 py-3 text-right">{u.calls}</td>
                  <td className="px-4 py-3 text-right text-indigo-600">{formatNumber(u.prompt_tokens)}</td>
                  <td className="px-4 py-3 text-right text-teal-600">{formatNumber(u.completion_tokens)}</td>
                  <td className="px-4 py-3 text-right font-medium">{formatNumber(u.prompt_tokens + u.completion_tokens)}</td>
                </tr>
              ))}
              {(!data || data.by_user.length === 0) && (
                <tr><td colSpan={5} className="text-center py-10 text-muted-foreground">暂无数据</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
