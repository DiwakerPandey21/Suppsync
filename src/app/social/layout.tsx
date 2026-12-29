import type { Metadata } from 'next'

export const metadata: Metadata = {
    title: 'SuppSync - Community',
    description: 'Connect with friends, squads, and consistency challenges.',
}

export default function SocialLayout({ children }: { children: React.ReactNode }) {
    return <div className="w-full min-w-0">{children}</div>
}
