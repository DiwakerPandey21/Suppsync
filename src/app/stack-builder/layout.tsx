import type { Metadata } from 'next'

export const metadata: Metadata = {
    title: 'SuppSync - Stack Builder',
    description: 'Build a supplement stack tailored to your training and wellness goals.',
}

export default function StackBuilderLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="w-full min-w-0 pb-[108px] md:pb-8">
            {children}
        </div>
    )
}
