import { AuthProvider, useAuth } from '@/context/AuthContext'
import AuthPage from '@/components/AuthPage'
import ChatLayout from '@/components/ChatLayout'

function AppContent() {
  const { isAuthenticated } = useAuth()
  return isAuthenticated ? <ChatLayout /> : <AuthPage />
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  )
}
