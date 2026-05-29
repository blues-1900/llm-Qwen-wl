import React, { useEffect, useState } from 'react'
import { useAdminAuth } from '@/context/AuthContext'
import { ModelConfig } from '@/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { adminApi } from '@/lib/api'
import { Plus, Edit2, Trash2, Save, Star, Check } from 'lucide-react'

export default function ModelConfigPage() {
  const { token } = useAdminAuth()
  const [configs, setConfigs] = useState<ModelConfig[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<ModelConfig | null>(null)
  const [form, setForm] = useState({ model_name: 'qwen-turbo', api_key: '', is_default: 0, status: 1 })
  const [formError, setFormError] = useState('')

  const load = async () => {
    if (!token) return
    setLoading(true)
    setConfigs(await adminApi<ModelConfig[]>('/api/admin/model-configs'))
    setLoading(false)
  }

  useEffect(() => { load() }, [token])

  const openCreate = () => {
    setEditing(null)
    setForm({ model_name: 'qwen-turbo', api_key: '', is_default: 0, status: 1 })
    setFormError('')
    setShowModal(true)
  }

  const openEdit = (c: ModelConfig) => {
    setEditing(c)
    setForm({ model_name: c.model_name, api_key: c.api_key, is_default: c.is_default, status: c.status })
    setFormError('')
    setShowModal(true)
  }

  const handleSave = async () => {
    if (!token) return
    setFormError('')
    try {
      if (editing) {
        await adminApi(`/api/admin/model-configs/${editing.id}`, {
          method: 'PUT', body: JSON.stringify(form),
        })
      } else {
        await adminApi('/api/admin/model-configs', {
          method: 'POST', body: JSON.stringify(form),
        })
      }
      setShowModal(false)
      load()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '操作失败')
    }
  }

  const handleDelete = async (id: number) => {
    if (!token || !confirm('确定要删除此模型配置吗？')) return
    await adminApi(`/api/admin/model-configs/${id}`, { method: 'DELETE' })
    load()
  }

  const setDefault = async (id: number) => {
    if (!token) return
    await adminApi(`/api/admin/model-configs/${id}`, {
      method: 'PUT', body: JSON.stringify({ is_default: 1 }),
    })
    load()
  }

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto animate-fade-in">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-lg font-bold">模型配置</h1>
        <Button onClick={openCreate}><Plus className="w-4 h-4 mr-1.5" />添加模型</Button>
      </div>

      <div className="grid gap-3">
        {configs.map(c => (
          <div key={c.id} className="bg-card border border-border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-medium text-sm">{c.model_name}</span>
                {c.is_default === 1 && <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />}
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${c.status === 1 ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                  {c.status === 1 ? '启用' : '禁用'}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1 truncate">API Key: {c.api_key.slice(0, 12)}...{c.api_key.slice(-4)}</p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {c.is_default !== 1 && (
                <Button variant="outline" size="sm" onClick={() => setDefault(c.id)}>
                  <Check className="w-3.5 h-3.5 mr-1" />设为默认
                </Button>
              )}
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(c)}><Edit2 className="w-3.5 h-3.5" /></Button>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDelete(c.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
            </div>
          </div>
        ))}
        {configs.length === 0 && <p className="text-center py-10 text-muted-foreground">{loading ? '加载中...' : '暂无模型配置'}</p>}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowModal(false)} />
          <div className="relative bg-card border border-border rounded-2xl p-6 w-full max-w-md shadow-2xl animate-fade-in">
            <h2 className="text-base font-bold mb-4">{editing ? '编辑模型配置' : '添加模型'}</h2>
            <div className="space-y-3">
              <div>
                <label className="text-sm font-medium">模型名称</label>
                <Input className="mt-1" value={form.model_name} onChange={e => setForm(p => ({ ...p, model_name: e.target.value }))} placeholder="例如 qwen-turbo, qwen-plus, qwen-max..." />
              </div>
              <div><label className="text-sm font-medium">API Key</label><Input className="mt-1" value={form.api_key} onChange={e => setForm(p => ({ ...p, api_key: e.target.value }))} placeholder="sk-..." /></div>
              <div><label className="text-sm font-medium">状态</label>
                <select className="mt-1 w-full h-9 rounded-lg border border-border bg-card px-3 text-sm" value={form.status} onChange={e => setForm(p => ({ ...p, status: Number(e.target.value) }))}>
                  <option value={1}>启用</option>
                  <option value={0}>禁用</option>
                </select>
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
