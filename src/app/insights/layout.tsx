import type { Metadata } from 'next'

export const metadata: Metadata = {
    title: 'SuppSync - Insights',
    description: '14-day subjective scores, adherence trends, and stack summary.',
}

export default function InsightsLayout({
    children,
}: {
    children: React.ReactNode
}) {
    return <div className="w-full min-w-0">{children}</div>
}
