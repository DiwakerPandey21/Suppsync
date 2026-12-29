import { ReactNode } from 'react'
import type { Metadata } from 'next'

export const metadata: Metadata = {
    title: 'Discover - SuppSync',
    description: 'Discover and adopt curated supplement protocols',
}

export default function DiscoverLayout({ children }: { children: ReactNode }) {
    return <>{children}</>
}
