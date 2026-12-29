import type { Metadata } from 'next'

export const metadata: Metadata = {
    title: 'SuppSync - Stack Coach',
    description: 'Ask questions about supplement timing, interactions, and your logged stack.',
}

export default function ChatLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="w-full min-w-0 pb-[108px] lg:pb-4 h-[calc(100dvh-2rem)] lg:h-[calc(100dvh-4rem)] min-h-[540px]">
            {children}
        </div>
    )
}
