import { ReactNode } from 'react'
import type { Metadata } from 'next'

export const metadata: Metadata = {
    title: 'Discover - SuppSync',
    description: 'Discover and adopt famous supplement protocols',
}

export default function DiscoverLayout({ children }: { children: ReactNode }) {
    return (
        <main className="w-full max-w-[var(--content-max-width)] mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            {children}
        </main>
    )
}
