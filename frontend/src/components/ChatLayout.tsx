import React, { useState, useCallback } from 'react'
import Sidebar from './Sidebar'
import ChatArea from './ChatArea'
import { ChatProvider } from '@/context/ChatContext'

export default function ChatLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const toggleSidebar = useCallback(() => setSidebarOpen(prev => !prev), [])
  const closeSidebar = useCallback(() => setSidebarOpen(false), [])

  return (
    <ChatProvider>
      <div className="flex h-screen overflow-hidden bg-background">
        {/* Desktop sidebar — always visible, collapsible */}
        <div className="hidden md:block shrink-0">
          <Sidebar />
        </div>

        {/* Mobile sidebar — overlay with backdrop */}
        <div
          className={`fixed inset-0 z-40 md:hidden transition-all duration-300 ${
            sidebarOpen
              ? 'opacity-100 pointer-events-auto'
              : 'opacity-0 pointer-events-none'
          }`}
        >
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={closeSidebar}
          />
          {/* Sidebar panel */}
          <div
            className={`absolute inset-y-0 left-0 w-[280px] max-w-[85vw] transition-transform duration-300 ${
              sidebarOpen ? 'translate-x-0' : '-translate-x-full'
            }`}
          >
            <Sidebar onClose={closeSidebar} />
          </div>
        </div>

        {/* Main chat area */}
        <ChatArea onMenuClick={toggleSidebar} />
      </div>
    </ChatProvider>
  )
}
