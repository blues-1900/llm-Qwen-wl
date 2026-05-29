import React from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAdminAuth } from '@/context/AuthContext'
import Layout from '@/components/Layout'
import LoginPage from '@/pages/LoginPage'
import Dashboard from '@/pages/Dashboard'
import UsersPage from '@/pages/Users'
import ModelConfigPage from '@/pages/ModelConfig'
import RecordsPage from '@/pages/Records'
import TokenUsagePage from '@/pages/TokenUsage'
import LogsPage from '@/pages/Logs'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { token } = useAdminAuth()
  if (!token) return <Navigate to="/admin/login" replace />
  return <>{children}</>
}

function AppRoutes() {
  const { token } = useAdminAuth()

  return (
    <Routes>
      <Route path="/admin/login" element={token ? <Navigate to="/admin" replace /> : <LoginPage />} />
      <Route path="/admin" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route index element={<Dashboard />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="model-config" element={<ModelConfigPage />} />
        <Route path="records" element={<RecordsPage />} />
        <Route path="tokens" element={<TokenUsagePage />} />
        <Route path="logs" element={<LogsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}
