import type { Metadata } from 'next'

export const metadata: Metadata = {
    title: 'SuppSync - Supplement Library',
    description: 'Manage your supplement stack, daily schedules, inventory, and protocol versions.',
}

export default function LibraryLayout({ children }: { children: React.ReactNode }) {
    return (
        <main className="w-full max-w-[var(--content-max-width)] mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            {children}
        </main>
    )
}
