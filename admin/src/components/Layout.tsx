import React, { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAdminAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/button'
import {
  LayoutDashboard, Users, Cpu, MessageSquare, BarChart3, ScrollText, LogOut, Menu, X, ChevronRight
} from 'lucide-react'
import { cn } from '@/lib/utils'

const navItems = [
  { path: '/admin', icon: LayoutDashboard, label: '仪表盘', end: true },
  { path: '/admin/users', icon: Users, label: '用户管理' },
  { path: '/admin/model-config', icon: Cpu, label: '模型配置' },
  { path: '/admin/records', icon: MessageSquare, label: '问答记录' },
  { path: '/admin/tokens', icon: BarChart3, label: 'Token 消耗' },
  { path: '/admin/logs', icon: ScrollText, label: 'API 日志' },
]

export default function Layout() {
  const { user, logout } = useAdminAuth()
  const navigate = useNavigate()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const handleLogout = () => {
    logout()
    navigate('/admin/login')
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Sidebar - Desktop */}
      <aside className="hidden md:flex w-[240px] flex-col bg-sidebar text-sidebar-foreground">
        <div className="px-5 py-4 border-b border-sidebar-border">
          <h1 className="text-sm font-semibold tracking-wide flex items-center gap-2">
            <ShieldIcon className="w-4 h-4 text-primary-foreground/60" />
            管理后台
          </h1>
        </div>
        <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-0.5">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.end}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) => cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-150',
                isActive
                  ? 'bg-sidebar-active text-sidebar-foreground font-medium'
                  : 'text-sidebar-foreground/60 hover:bg-sidebar-hover hover:text-sidebar-foreground'
              )}
            >
              <item.icon className="w-4 h-4 shrink-0" />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-sidebar-border p-3">
          <div className="flex items-center justify-between">
            <div className="min-w-0">
              <p className="text-xs font-medium truncate text-sidebar-foreground/80">{user?.username}</p>
              <p className="text-[10px] text-sidebar-foreground/40">管理员</p>
            </div>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-sidebar-foreground/40 hover:text-red-400" onClick={handleLogout} title="退出登录">
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </aside>

      {/* Mobile menu overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[260px] max-w-[85vw] bg-sidebar text-sidebar-foreground flex flex-col animate-slide-in-left">
            <div className="flex items-center justify-between px-5 py-4 border-b border-sidebar-border">
              <h1 className="text-sm font-semibold">管理后台</h1>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-sidebar-foreground/60" onClick={() => setMobileMenuOpen(false)}>
                <X className="w-5 h-5" />
              </Button>
            </div>
            <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-0.5">
              {navItems.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) => cn(
                    'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-150',
                    isActive
                      ? 'bg-sidebar-active text-sidebar-foreground font-medium'
                      : 'text-sidebar-foreground/60 hover:bg-sidebar-hover hover:text-sidebar-foreground'
                  )}
                >
                  <item.icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </NavLink>
              ))}
            </nav>
            <div className="border-t border-sidebar-border p-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium truncate text-sidebar-foreground/80">{user?.username}</p>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-sidebar-foreground/40 hover:text-red-400" onClick={handleLogout}>
                  <LogOut className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile header */}
        <div className="md:hidden flex items-center gap-3 px-4 py-3 border-b border-border bg-card">
          <Button variant="ghost" size="icon" className="h-8 w-8 -ml-1" onClick={() => setMobileMenuOpen(true)}>
            <Menu className="w-5 h-5" />
          </Button>
          <h1 className="text-sm font-medium truncate">管理后台</h1>
        </div>

        {/* Page content */}
        <div className="flex-1 overflow-y-auto">
          <Outlet />
        </div>
      </div>
    </div>
  )
}

// Simple inline shield icon to avoid extra imports
function ShieldIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
    </svg>
  )
}
