import React, { useEffect, useState, useCallback } from 'react'
import { useAdminAuth } from '@/context/AuthContext'
import { User, Paginated } from '@/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { formatDate, formatNumber } from '@/lib/utils'
import { adminApi } from '@/lib/api'
import { Plus, Search, Edit2, Trash2, Save } from 'lucide-react'

export default function UsersPage() {
  const { token } = useAdminAuth()
  const [data, setData] = useState<Paginated<User> | null>(null)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)

  const [showModal, setShowModal] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [form, setForm] = useState({ username: '', password: '', role: 'user', token_quota: -1 })
  const [formError, setFormError] = useState('')

  const load = useCallback(async (p: number, s: string) => {
    if (!token) return
    setLoading(true)
    try {
      setData(await adminApi<Paginated<User>>(`/api/admin/users?page=${p}&page_size=20&search=${encodeURIComponent(s)}`))
    } catch { /* 401 handled by adminApi */ }
    setLoading(false)
  }, [token])

  useEffect(() => { load(page, search) }, [load, page, search])

  const openCreate = () => {
    setEditingUser(null)
    setForm({ username: '', password: '', role: 'user', token_quota: -1 })
    setFormError('')
    setShowModal(true)
  }

  const openEdit = (u: User) => {
    setEditingUser(u)
    setForm({ username: u.username, password: '', role: u.role, token_quota: u.token_quota ?? -1 })
    setFormError('')
    setShowModal(true)
  }

  const handleSave = async () => {
    if (!token) return
    setFormError('')
    try {
      if (editingUser) {
        const body: Record<string, string | number> = { username: form.username, role: form.role, token_quota: form.token_quota }
        if (form.password) body.password = form.password
        await adminApi(`/api/admin/users/${editingUser.id}`, {
          method: 'PUT', body: JSON.stringify(body),
        })
      } else {
        await adminApi('/api/admin/users', {
          method: 'POST', body: JSON.stringify(form),
        })
      }
      setShowModal(false)
      load(page, search)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '操作失败')
    }
  }

  const handleDelete = async (userId: number) => {
    if (!token || !confirm('确定要删除此用户吗？此操作不可恢复。')) return
    await adminApi(`/api/admin/users/${userId}`, { method: 'DELETE' })
    load(page, search)
  }

  const totalPages = data ? Math.ceil(data.total / data.page_size) : 0

  const quotaLabel = (q: number) => q === -1 ? '不限' : q === 0 ? '已禁用' : formatNumber(q)

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <h1 className="text-lg font-bold">用户管理</h1>
        <div className="flex gap-2">
          <div className="relative flex-1 sm:flex-none">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground/40" />
            <Input className="pl-9 w-full sm:w-56" placeholder="搜索用户名..." value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} />
          </div>
          <Button onClick={openCreate} className="shrink-0"><Plus className="w-4 h-4 mr-1.5" />新增用户</Button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 border-b border-border">
              <tr>
                <th className="text-left px-3 py-3 font-medium text-muted-foreground">ID</th>
                <th className="text-left px-3 py-3 font-medium text-muted-foreground">用户名</th>
                <th className="text-left px-3 py-3 font-medium text-muted-foreground">角色</th>
                <th className="text-right px-3 py-3 font-medium text-muted-foreground">Token配额</th>
                <th className="text-left px-3 py-3 font-medium text-muted-foreground hidden md:table-cell">注册时间</th>
                <th className="text-right px-3 py-3 font-medium text-muted-foreground">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data?.items.map(u => (
                <tr key={u.id} className="hover:bg-muted/20">
                  <td className="px-3 py-3 text-muted-foreground text-xs">{u.id}</td>
                  <td className="px-3 py-3 font-medium text-sm">{u.username}</td>
                  <td className="px-3 py-3">
                    <span className={`inline-flex text-xs px-2 py-0.5 rounded-full font-medium ${u.role === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>
                      {u.role === 'admin' ? '管理员' : '用户'}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right">
                    <span className={`text-xs ${u.token_quota === 0 ? 'text-destructive' : u.token_quota === -1 ? 'text-muted-foreground' : 'text-foreground'}`}>
                      {quotaLabel(u.token_quota)}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-muted-foreground text-xs hidden md:table-cell">{formatDate(u.created_at)}</td>
                  <td className="px-3 py-3 text-right">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(u)}><Edit2 className="w-3.5 h-3.5" /></Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => handleDelete(u.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
                  </td>
                </tr>
              ))}
              {(!data || data.items.length === 0) && (
                <tr><td colSpan={6} className="text-center py-10 text-muted-foreground">{loading ? '加载中...' : '暂无数据'}</td></tr>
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

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowModal(false)} />
          <div className="relative bg-card border border-border rounded-2xl p-6 w-full max-w-md shadow-2xl animate-fade-in">
            <h2 className="text-base font-bold mb-4">{editingUser ? '编辑用户' : '新增用户'}</h2>
            <div className="space-y-3">
              <div><label className="text-sm font-medium">用户名</label><Input className="mt-1" value={form.username} onChange={e => setForm(p => ({ ...p, username: e.target.value }))} /></div>
              <div><label className="text-sm font-medium">密码{editingUser && ' (留空不修改)'}</label><Input className="mt-1" type="password" value={form.password} onChange={e => setForm(p => ({ ...p, password: e.target.value }))} placeholder={editingUser ? '留空则不修改密码' : ''} /></div>
              <div>
                <label className="text-sm font-medium">角色</label>
                <select className="mt-1 w-full h-9 rounded-lg border border-border bg-card px-3 text-sm" value={form.role} onChange={e => setForm(p => ({ ...p, role: e.target.value }))}>
                  <option value="user">用户</option>
                  <option value="admin">管理员</option>
                </select>
              </div>
              <div>
                <label className="text-sm font-medium">Token 配额 <span className="text-muted-foreground font-normal">(-1=不限, 0=禁用)</span></label>
                <Input className="mt-1" type="number" value={form.token_quota} onChange={e => setForm(p => ({ ...p, token_quota: Number(e.target.value) }))} />
              </div>
              {formError && <div className="text-sm text-destructive bg-destructive/10 rounded-lg px-3 py-2">{formError}</div>}
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <Button variant="outline" onClick={() => setShowModal(false)}>取消</Button>
              <Button onClick={handleSave}><Save className="w-4 h-4 mr-1.5" />保存</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
