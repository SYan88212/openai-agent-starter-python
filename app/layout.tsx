import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { Fredoka, Nunito } from 'next/font/google'
import './globals.css'

const displayFont = Fredoka({
  subsets: ['latin'],
  variable: '--font-display',
})

const bodyFont = Nunito({
  subsets: ['latin'],
  variable: '--font-body',
})

export const metadata: Metadata = {
  title: 'AI投资人',
  description: '毒舌但专业的副业投资验证 Agent，联网搜证后给出投资判断。',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode
}>) {
  return (
    <html lang="zh-CN">
      <body className={`${displayFont.variable} ${bodyFont.variable}`}>
        {children}
      </body>
    </html>
  )
}
