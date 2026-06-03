import React from 'react'
import { ArrowRight } from 'lucide-react'

interface Props {
  onSuggestion: (text: string) => void
}

const suggestions = [
  { icon: '🎾', text: '识别打网球的运动照片，分析动作技术参数' },
  { icon: '🎾', text: '识别视频中的击球动作、统计击球次数以及识别击球速度' },
]

export default function WelcomeScreen({ onSuggestion }: Props) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center px-4 py-12">
      {/* Logo */}
      <div className="w-16 h-16 md:w-20 md:h-20 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center mb-4 md:mb-6 shadow-glow overflow-hidden">
        <img src="/logo.png" alt="LLM 问答系统" className="w-full h-full object-cover" />
      </div>

      <h2 className="text-xl md:text-2xl font-bold text-foreground mb-1 md:mb-2">有什么我可以帮忙的？</h2>
      <p className="text-muted-foreground text-xs md:text-sm mb-8 md:mb-10 px-4 text-center">基于开源大模型，随时为你提供帮助</p>

      {/* Suggestions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-xl">
        {suggestions.map((s, i) => (
          <button
            key={i}
            onClick={() => onSuggestion(s.text)}
            className="flex items-center gap-2.5 md:gap-3 px-3 md:px-4 py-3 md:py-3.5 rounded-xl border border-border bg-card hover:bg-accent hover:border-accent-foreground/10 transition-all duration-200 text-left group animate-fade-in"
            style={{ animationDelay: `${i * 0.08}s` }}
          >
            <span className="text-base md:text-lg shrink-0">{s.icon}</span>
            <span className="text-xs md:text-sm text-muted-foreground group-hover:text-foreground transition-colors flex-1">
              {s.text}
            </span>
            <ArrowRight className="w-4 h-4 text-muted-foreground/30 group-hover:text-primary group-hover:translate-x-1 transition-all" />
          </button>
        ))}
      </div>
    </div>
  )
}
