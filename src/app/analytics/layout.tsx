import type { Metadata } from 'next'

export const metadata: Metadata = {
    title: 'SuppSync - Analytics',
    description: 'Adherence, subjective check-ins, and lab trends.',
}

export default function AnalyticsLayout({ children }: { children: React.ReactNode }) {
    return <div className="w-full min-w-0">{children}</div>
}
