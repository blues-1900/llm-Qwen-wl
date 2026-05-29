import React, { useEffect, useState } from 'react'
import { useAdminAuth } from '@/context/AuthContext'
import { Stats } from '@/types'
import { formatNumber } from '@/lib/utils'
import { adminApi } from '@/lib/api'
import { Users, MessageSquare, Cpu, BarChart3, TrendingUp, AlertCircle } from 'lucide-react'

export default function Dashboard() {
  const { token } = useAdminAuth()
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!token) return
    adminApi<Stats>('/api/admin/stats')
      .then(setStats)
      .finally(() => setLoading(false))
  }, [token])

  if (loading) return <div className="flex items-center justify-center h-full text-muted-foreground text-sm">加载中...</div>
  if (!stats) return <div className="flex items-center justify-center h-full text-muted-foreground text-sm">加载失败</div>

  const cards = [
    { label: '用户总数', value: stats.total_users, icon: Users, color: 'text-blue-600 bg-blue-50' },
    { label: '会话总数', value: stats.total_sessions, icon: MessageSquare, color: 'text-green-600 bg-green-50' },
    { label: '问答记录', value: stats.total_records, icon: Cpu, color: 'text-purple-600 bg-purple-50' },
    { label: 'API 调用', value: stats.total_api_calls, icon: BarChart3, color: 'text-orange-600 bg-orange-50' },
    { label: 'Prompt Tokens', value: formatNumber(stats.total_prompt_tokens), icon: TrendingUp, color: 'text-indigo-600 bg-indigo-50' },
    { label: 'Completion Tokens', value: formatNumber(stats.total_completion_tokens), icon: TrendingUp, color: 'text-teal-600 bg-teal-50' },
  ]

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto animate-fade-in">
      <h1 className="text-lg font-bold mb-6">仪表盘</h1>

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 md:gap-4 mb-6">
        {cards.map((card) => (
          <div key={card.label} className="bg-card border border-border rounded-xl p-3 md:p-4">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center mb-2 md:mb-3 ${card.color}`}>
              <card.icon className="w-4 h-4" />
            </div>
            <p className="text-2xl font-bold text-foreground">{card.value}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{card.label}</p>
          </div>
        ))}
      </div>

      {/* Status */}
      <div className="grid grid-cols-2 gap-3 md:gap-4">
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-3 h-3 rounded-full bg-emerald-500" />
            <span className="text-sm font-medium text-foreground">成功调用</span>
          </div>
          <p className="text-2xl font-bold text-emerald-600">{stats.success_calls}</p>
          <p className="text-xs text-muted-foreground mt-1">
            {stats.total_api_calls > 0 ? ((stats.success_calls / stats.total_api_calls) * 100).toFixed(1) : 0}% 成功率
          </p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-3 h-3 rounded-full bg-red-500" />
            <span className="text-sm font-medium text-foreground">失败调用</span>
          </div>
          <p className="text-2xl font-bold text-red-600">{stats.error_calls}</p>
          <p className="text-xs text-muted-foreground mt-1">
            {stats.total_api_calls > 0 ? ((stats.error_calls / stats.total_api_calls) * 100).toFixed(1) : 0}% 失败率
          </p>
        </div>
      </div>
    </div>
  )
}
