import { ReactNode } from 'react'
import type { Metadata } from 'next'

export const metadata: Metadata = {
    title: 'SuppSync - Labs & Genetics',
    description: 'Track your biomarkers, reference ranges, and genetics.',
}

export default function LabsLayout({ children }: { children: ReactNode }) {
    return <div className="w-full min-w-0">{children}</div>
}
