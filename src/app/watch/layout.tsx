import { ReactNode } from 'react'
import type { Metadata } from 'next'

export const metadata: Metadata = {
    title: 'SuppSync Watch',
    description: 'Compact daily supplement checklist view',
    appleWebApp: {
        title: 'SuppSync Watch',
        statusBarStyle: 'default',
        capable: true,
    },
}

export default function WatchLayout({ children }: { children: ReactNode }) {
    return (
        <div className="w-full max-w-[380px] mx-auto pb-[108px] md:pb-8">
            {children}
        </div>
    )
}
