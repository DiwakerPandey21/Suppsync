import type { Metadata } from 'next'

export const metadata: Metadata = {
    title: 'SuppSync - Supplement Library',
    description: 'Manage your supplement stack, daily schedules, inventory, and protocol versions.',
}

export default function LibraryLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="w-full min-w-0">
            {children}
        </div>
    )
}
