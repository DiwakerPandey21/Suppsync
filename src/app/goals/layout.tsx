import type { Metadata } from 'next'

export const metadata: Metadata = {
    title: 'SuppSync - Goals & Planning',
    description: 'Set and track your supplement, fitness, and recovery targets.',
}

export default function GoalsLayout({ children }: { children: React.ReactNode }) {
    return (
        <main className="w-full max-w-[var(--content-max-width)] mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            {children}
        </main>
    )
}
