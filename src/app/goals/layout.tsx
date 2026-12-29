import type { Metadata } from 'next'

export const metadata: Metadata = {
    title: 'SuppSync - Goals & Planning',
    description: 'Set and track your supplement, fitness, and recovery targets.',
}

export default function GoalsLayout({ children }: { children: React.ReactNode }) {
    return <div className="w-full min-w-0">{children}</div>
}
