import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'URL抽出サービス',
  description: 'URLから商品名・イベント名・開催日・金額を自動抽出',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  )
}